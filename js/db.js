// Имитация базы данных поверх localStorage.
const DB = (() => {
  const KEY = 'sp_registry_db';
  const COLLECTIONS = ['departments', 'doctors', 'patients', 'slots', 'appointments'];
  // Внешние ключи: коллекция -> [зависимая коллекция, поле]
  const REFS = {
    departments: [['doctors', 'departmentId']],
    doctors: [['slots', 'doctorId']],
    patients: [['appointments', 'patientId']],
    slots: [['appointments', 'slotId']]
  };
  let data = null;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { throw new Error('Не удалось сохранить данные: хранилище недоступно или переполнено'); }
  }
  function reset() { data = buildSeed(); save(); }
  function load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY));
      if (parsed && COLLECTIONS.every(c => Array.isArray(parsed[c]))) { data = parsed; return 'loaded'; }
    } catch (e) { /* повреждённые данные заменяются начальными */ }
    reset();
    return 'seeded';
  }
  const all = c => data[c].map(r => ({ ...r }));
  const get = (c, id) => all(c).find(r => r.id === Number(id)) || null;
  function insert(c, record) {
    const id = data[c].reduce((m, r) => Math.max(m, r.id), 0) + 1;
    data[c].push({ ...record, id });
    save();
    return id;
  }
  function update(c, id, patch) {
    const r = data[c].find(x => x.id === Number(id));
    if (!r) throw new Error('Запись не найдена');
    Object.assign(r, patch, { id: r.id });
    save();
  }
  function remove(c, id) {
    const used = (REFS[c] || []).some(([child, field]) => data[child].some(r => r[field] === Number(id)));
    if (used) throw new Error('Удаление невозможно: есть связанные записи');
    data[c] = data[c].filter(r => r.id !== Number(id));
    save();
  }
  return { load, reset, all, get, insert, update, remove };
})();
