// Начальные тестовые данные. Все пациенты и врачи вымышлены.
function buildSeed() {
  const departments = ['Терапия', 'Кардиология', 'Неврология', 'Эндокринология', 'Хирургия', 'Оториноларингология']
    .map((name, i) => ({ id: i + 1, name }));
  const doctors = [
    ['Орлова Марина Игоревна', 1, '101'], ['Белов Антон Сергеевич', 1, '102'],
    ['Крылова Ольга Павловна', 2, '205'], ['Жуков Денис Андреевич', 3, '207'],
    ['Фомина Елена Юрьевна', 4, '310'], ['Гусев Павел Романович', 5, '114'],
    ['Лапина Ирина Олеговна', 6, '312']
  ].map((d, i) => ({ id: i + 1, fio: d[0], departmentId: d[1], room: d[2] }));
  const patients = [
    ['Иванов Пётр Алексеевич', '1985-03-14', '+7 900 000-00-01'],
    ['Смирнова Анна Викторовна', '1992-11-02', '+7 900 000-00-02'],
    ['Кузнецов Илья Олегович', '1978-07-25', '+7 900 000-00-03'],
    ['Попова Дарья Михайловна', '2001-01-30', '+7 900 000-00-04']
  ].map((p, i) => ({ id: i + 1, fio: p[0], birth: p[1], phone: p[2] }));
  // Расписание: ближайшие 5 рабочих дней, по 6 талонов на врача
  const slots = [];
  const day = new Date();
  let added = 0, id = 1;
  while (added < 5) {
    day.setDate(day.getDate() + 1);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    const date = [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-');
    doctors.forEach(d => ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30']
      .forEach(time => slots.push({ id: id++, doctorId: d.id, date, time })));
    added++;
  }
  const appointments = [[1, 1, 'confirmed'], [2, 8, 'new'], [3, 13, 'done'], [4, 20, 'cancelled']]
    .map((a, i) => ({ id: i + 1, patientId: a[0], slotId: a[1], status: a[2],
      complaint: 'Плановый приём', conclusion: a[2] === 'done' ? 'Рекомендовано наблюдение' : '' }));
  return { version: 1, departments, doctors, patients, slots, appointments };
}
