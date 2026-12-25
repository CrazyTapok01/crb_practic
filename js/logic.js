// Бизнес-логика записи на приём.
const Logic = (() => {
  const STATUS = { new: 'Создана', confirmed: 'Подтверждена', arrived: 'Пациент явился', done: 'Приём завершён', cancelled: 'Отменена' };
  // Разрешённые переходы: статус -> { новый статус: роли }
  const FLOW = {
    new: { confirmed: ['registrar'], cancelled: ['patient', 'registrar'] },
    confirmed: { arrived: ['registrar'], cancelled: ['patient', 'registrar'] },
    arrived: { done: ['doctor'] },
    done: {}, cancelled: {}
  };
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

  function validatePatient(p) {
    if (!/^[А-ЯЁ][а-яё-]+( [А-ЯЁ][а-яё-]+){1,2}$/.test(p.fio || '')) throw new Error('ФИО: два или три слова кириллицей с заглавной буквы');
    if (!p.birth || p.birth > today() || p.birth < '1900-01-01') throw new Error('Укажите корректную дату рождения');
    if (!/^\+7 \d{3} \d{3}-\d{2}-\d{2}$/.test(p.phone || '')) throw new Error('Телефон в формате +7 900 000-00-00');
  }
  function savePatient(p, id) {
    validatePatient(p);
    if (DB.all('patients').some(x => x.id !== id && x.fio === p.fio && x.birth === p.birth)) throw new Error('Такой пациент уже зарегистрирован');
    if (id) { DB.update('patients', id, p); return id; }
    return DB.insert('patients', p);
  }
  const isFree = slotId => !DB.all('appointments').some(a => a.slotId === Number(slotId) && a.status !== 'cancelled');
  function book(patientId, slotId, complaint) {
    const slot = DB.get('slots', slotId);
    if (!DB.get('patients', patientId)) throw new Error('Выберите пациента');
    if (!slot) throw new Error('Выберите время приёма');
    if (slot.date < today()) throw new Error('Нельзя записаться на прошедшую дату');
    if (!isFree(slotId)) throw new Error('Это время уже занято');
    const clash = DB.all('appointments').some(a => {
      if (a.patientId !== Number(patientId) || a.status === 'cancelled') return false;
      const s = DB.get('slots', a.slotId);
      return s.date === slot.date && s.time === slot.time;
    });
    if (clash) throw new Error('У пациента уже есть запись на это время');
    const text = (complaint || '').trim();
    if (text.length < 3 || text.length > 300) throw new Error('Причина обращения: от 3 до 300 символов');
    return DB.insert('appointments', { patientId: Number(patientId), slotId: Number(slotId), status: 'new', complaint: text, conclusion: '' });
  }
  const actions = (a, role) => Object.keys(FLOW[a.status]).filter(s => FLOW[a.status][s].includes(role));
  function setStatus(id, status, role, conclusion) {
    const a = DB.get('appointments', id);
    if (!a) throw new Error('Запись не найдена');
    if (!actions(a, role).includes(status)) throw new Error('Действие недоступно для этой роли или статуса');
    const patch = { status };
    if (status === 'done') {
      if ((conclusion || '').trim().length < 5) throw new Error('Заполните заключение врача (не менее 5 символов)');
      patch.conclusion = conclusion.trim();
    }
    DB.update('appointments', id, patch);
  }
  // Запись вместе со связанными объектами
  function view(a) {
    const slot = DB.get('slots', a.slotId), doctor = DB.get('doctors', slot.doctorId);
    return { ...a, slot, doctor, patient: DB.get('patients', a.patientId), department: DB.get('departments', doctor.departmentId) };
  }
  function report(from, to) {
    const rows = DB.all('appointments').map(view).filter(a => (!from || a.slot.date >= from) && (!to || a.slot.date <= to));
    const byStatus = Object.keys(STATUS).map(s => [STATUS[s], rows.filter(a => a.status === s).length]);
    const byDepartment = DB.all('departments').map(d => {
      const r = rows.filter(a => a.department.id === d.id);
      return [d.name, r.length, r.filter(a => a.status === 'done').length, r.filter(a => a.status === 'cancelled').length];
    });
    return { total: rows.length, byStatus, byDepartment };
  }
  return { STATUS, today, validatePatient, savePatient, isFree, book, actions, setStatus, view, report };
})();
