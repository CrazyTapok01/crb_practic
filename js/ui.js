// Интерфейс: страницы, навигация, формы.
(() => {
  const $ = s => document.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ruDate = d => d.split('-').reverse().join('.');
  const state = { role: 'patient', who: 1, q: '', dep: '', status: '', date: '', sort: 'date', from: '', to: '', edit: null };

  const PAGES = {
    home: ['О больнице', ['patient', 'registrar', 'doctor', 'admin']],
    doctors: ['Врачи', ['patient', 'registrar', 'admin']],
    book: ['Запись на приём', ['patient', 'registrar']],
    list: ['Записи', ['patient', 'registrar', 'doctor']],
    patients: ['Пациенты', ['registrar']],
    reports: ['Отчёты', ['registrar', 'admin']],
    admin: ['Управление', ['admin']]
  };
  const table = (head, rows) => rows.length
    ? `<div class="tablebox"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`
    : '<p class="card">Записей не найдено.</p>';
  const options = (list, sel, empty) => (empty ? `<option value="">${empty}</option>` : '') +
    list.map(([v, t]) => `<option value="${v}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const deps = () => DB.all('departments').map(d => [d.id, d.name]);
  const depName = id => DB.get('departments', id).name;
  const ava = fio => `<span class="ava">${esc(fio.split(' ').slice(0, 2).map(w => w[0]).join(''))}</span>`;
  const stat = (n, t) => `<div class="card stat"><b>${n}</b>${t}</div>`;
  const freeSlots = () => DB.all('slots').filter(s => s.date >= Logic.today() && Logic.isFree(s.id));

  const render = {
    home: () => `<section class="hero"><h2>Запись к врачу<br>без очереди в регистратуру</h2>
      <p>Выберите отделение, врача и удобное время. Статус записи виден на всех этапах — от заявки до заключения.</p>
      <a class="btn" href="#book">Записаться на приём</a><a class="ghost" href="#doctors">Наши врачи</a></section>
      <div class="grid">${stat(DB.all('departments').length, 'отделений в прототипе')}${stat(DB.all('doctors').length, 'врачей (вымышленные)')}${stat(freeSlots().length, 'свободных талонов')}</div>
      <h2>Сергиево-Посадская больница</h2><div class="grid">
      <div class="card"><h3>Адрес</h3>Новоугличское шоссе, д. 62а, г. Сергиев Посад, 141301</div>
      <div class="card"><h3>Режим работы</h3>Стационар — круглосуточно<br>Неотложная помощь: пн–пт 08:00–20:00, сб 08:00–15:00</div>
      <div class="card"><h3>Телефоны</h3>Справочная — 122<br>Экстренный вызов — 112<br>Платные услуги — +7 (496) 551-84-84</div></div>`,

    doctors: () => {
      const q = state.q.toLowerCase();
      const cards = DB.all('doctors').filter(d => (!state.dep || d.departmentId == state.dep) && d.fio.toLowerCase().includes(q))
        .sort((a, b) => a.fio.localeCompare(b.fio, 'ru'))
        .map(d => `<article class="card doc">${ava(d.fio)}<div><h3>${esc(d.fio)}</h3><span class="mute">${esc(depName(d.departmentId))} · кабинет ${esc(d.room)}</span></div></article>`);
      return `<div class="row bar"><label>Поиск по ФИО<input data-f="q" value="${esc(state.q)}"></label>
        <label>Отделение<select data-f="dep">${options(deps(), state.dep, 'Все')}</select></label></div>
        <div class="grid">${cards.join('') || '<p class="card">Врачи не найдены.</p>'}</div>`;
    },

    book: () => {
      const patients = DB.all('patients').filter(p => state.role !== 'patient' || p.id === state.who);
      const doctors = DB.all('doctors').filter(d => !state.dep || d.departmentId == state.dep);
      const free = freeSlots();
      const dates = [...new Set(free.map(s => s.date))].sort();
      const date = dates.includes(state.date) ? state.date : dates[0];
      return `<div class="row bar"><label>Отделение<select data-f="dep">${options(deps(), state.dep, 'Все')}</select></label>
        <label>Дата<select data-f="date">${options(dates.map(d => [d, ruDate(d)]), date)}</select></label></div>
        <form id="bookForm"><div class="grid">${doctors.map(d => `<article class="card"><div class="doc">${ava(d.fio)}<div><h3>${esc(d.fio)}</h3><span class="mute">${esc(depName(d.departmentId))}</span></div></div>
          <div class="slots">${free.filter(s => s.doctorId === d.id && s.date === date).map(s => `<label><input type="radio" name="slot" value="${s.id}"><span>${s.time}</span></label>`).join('') || '<span class="mute">Нет свободного времени</span>'}</div></article>`).join('')}</div>
        <div class="card" style="margin-top:16px"><div class="row">
        <label>Пациент<select name="patient">${options(patients.map(p => [p.id, p.fio]), state.who)}</select></label>
        <label style="flex:1">Причина обращения<input name="complaint" maxlength="300"></label>
        <button class="btn">Записаться</button></div></div></form>`;
    },

    list: () => {
      const q = state.q.toLowerCase();
      let rows = DB.all('appointments').map(Logic.view).filter(a =>
        (state.role !== 'patient' || a.patientId === state.who) &&
        (state.role !== 'doctor' || a.doctor.id === state.who) &&
        (!state.status || a.status === state.status) &&
        (a.patient.fio + ' ' + a.doctor.fio).toLowerCase().includes(q));
      const key = a => state.sort === 'patient' ? a.patient.fio : a.slot.date + a.slot.time;
      rows.sort((a, b) => key(a).localeCompare(key(b), 'ru'));
      return `<div class="row bar"><label>Поиск<input data-f="q" value="${esc(state.q)}"></label>
        <label>Статус<select data-f="status">${options(Object.entries(Logic.STATUS), state.status, 'Все')}</select></label>
        <label>Сортировка<select data-f="sort">${options([['date', 'По дате'], ['patient', 'По пациенту']], state.sort)}</select></label></div>` +
        table(['№', 'Дата и время', 'Пациент', 'Врач', 'Причина / заключение', 'Статус', 'Действия'], rows.map(a => [
          a.id, `${ruDate(a.slot.date)} ${a.slot.time}`, esc(a.patient.fio), `${esc(a.doctor.fio)}<br><small>${esc(a.department.name)}</small>`,
          esc(a.complaint) + (a.conclusion ? `<br><i>${esc(a.conclusion)}</i>` : ''), `<span class="badge s-${a.status}">${Logic.STATUS[a.status]}</span>`,
          Logic.actions(a, state.role).map(s => `<button class="${s === 'cancelled' ? 'ghost' : 'btn'}" data-status="${s}" data-id="${a.id}">${{ confirmed: 'Подтвердить', arrived: 'Отметить явку', done: 'Завершить приём', cancelled: 'Отменить' }[s]}</button>`).join('')
        ]));
    },

    patients: () => {
      const p = state.edit ? DB.get('patients', state.edit) : { fio: '', birth: '', phone: '' };
      const q = state.q.toLowerCase();
      return `<form id="patientForm" class="card"><h3>${state.edit ? 'Изменение карточки' : 'Новый пациент'}</h3><div class="row">
        <label>ФИО<input name="fio" size="34" value="${esc(p.fio)}"></label>
        <label>Дата рождения<input type="date" name="birth" value="${p.birth}"></label>
        <label>Телефон<input name="phone" placeholder="+7 900 000-00-00" value="${esc(p.phone)}"></label>
        <button class="btn">Сохранить</button></div></form>
        <div class="row bar" style="margin-top:16px"><label>Поиск<input data-f="q" value="${esc(state.q)}"></label></div>` +
        table(['ФИО', 'Дата рождения', 'Телефон', 'Действия'], DB.all('patients').filter(x => x.fio.toLowerCase().includes(q))
          .map(x => [esc(x.fio), ruDate(x.birth), esc(x.phone),
            `<button class="ghost" data-edit="${x.id}">Изменить</button><button class="ghost" data-del="patients" data-id="${x.id}">Удалить</button>`]));
    },

    reports: () => {
      const r = Logic.report(state.from, state.to);
      const max = Math.max(1, ...r.byDepartment.map(d => d[1]));
      return `<div class="row bar"><label>С даты<input type="date" data-f="from" value="${state.from}"></label>
        <label>По дату<input type="date" data-f="to" value="${state.to}"></label><button class="ghost" data-print>Печать</button></div>
        <div class="grid">${stat(r.total, 'всего записей')}${r.byStatus.map(([t, n]) => stat(n, t)).join('')}</div>
        <h2>Загрузка отделений</h2><div class="card">${r.byDepartment.map(d => `<b>${esc(d[0])}</b> <span class="mute" style="display:inline">записей: ${d[1]}, завершено: ${d[2]}, отменено: ${d[3]}</span><div class="meter"><i style="width:${d[1] / max * 100}%"></i></div>`).join('')}</div>`;
    },

    admin: () => `<form id="doctorForm" class="card"><h3>Новый врач</h3><div class="row">
      <label>ФИО<input name="fio" size="34"></label><label>Отделение<select name="dep">${options(deps())}</select></label>
      <label>Кабинет<input name="room" size="6"></label><button class="btn">Добавить</button></div></form>` +
      table(['Врач', 'Отделение', 'Действия'], DB.all('doctors').map(d => [esc(d.fio), esc(DB.get('departments', d.departmentId).name),
        `<button class="ghost" data-del="doctors" data-id="${d.id}">Удалить</button>`])) +
      '<p><button class="ghost" data-reset>Восстановить начальные данные</button></p>'
  };

  let timer;
  function notify(text, ok = true) {
    $('#msg').innerHTML = `<div class="${ok ? 'ok' : 'err'}">${esc(text)}</div>`;
    clearTimeout(timer);
    timer = setTimeout(() => { $('#msg').innerHTML = ''; }, 5000);
  }
  // Диалог подтверждения (вместо системных confirm и prompt)
  function ask(text, withInput = false) {
    const m = $('#modal'), input = $('#modalInput');
    $('#modalText').textContent = text;
    input.hidden = !withInput;
    input.value = '';
    m.returnValue = 'no';
    m.showModal();
    return new Promise(res => { m.onclose = () => res(m.returnValue === 'yes' ? input.value : null); });
  }
  function page() {
    const p = location.hash.slice(1);
    return PAGES[p] && PAGES[p][1].includes(state.role) ? p : 'home';
  }
  function draw() {
    const current = page();
    $('#nav').innerHTML = Object.entries(PAGES).filter(([, v]) => v[1].includes(state.role))
      .map(([k, v]) => `<a href="#${k}" class="${k === current ? 'active' : ''}">${v[0]}</a>`).join('');
    const people = state.role === 'patient' ? DB.all('patients') : state.role === 'doctor' ? DB.all('doctors') : [];
    $('#whoBox').hidden = !people.length;
    if (people.length) {
      if (!people.some(p => p.id === state.who)) state.who = people[0].id;
      $('#who').innerHTML = options(people.map(p => [p.id, p.fio]), state.who);
    }
    $('#title').textContent = PAGES[current][0];
    $('#view').innerHTML = render[current]();
  }
  // Выполнить действие и показать результат или ошибку
  function run(fn, okText) {
    try { fn(); draw(); notify(okText); } catch (e) { notify(e.message, false); }
  }

  $('#role').onchange = e => { state.role = e.target.value; state.who = 1; Object.assign(state, { q: '', dep: '', status: '', edit: null }); $('#msg').innerHTML = ''; draw(); };
  $('#who').onchange = e => { state.who = Number(e.target.value); draw(); };
  window.onhashchange = () => { Object.assign(state, { q: '', dep: '', status: '', edit: null }); $('#msg').innerHTML = ''; draw(); };

  $('#view').addEventListener('input', e => {
    const f = e.target.dataset.f;
    if (!f) return;
    state[f] = e.target.value;
    const pos = e.target.selectionStart;
    draw();
    const el = document.querySelector(`[data-f="${f}"]`);
    el.focus();
    if (f === 'q') el.setSelectionRange(pos, pos);
  });
  $('#view').addEventListener('submit', e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    for (const k in v) v[k] = v[k].trim();
    if (e.target.id === 'bookForm') run(() => Logic.book(v.patient, v.slot, v.complaint), 'Запись создана');
    if (e.target.id === 'patientForm') run(() => { Logic.savePatient(v, state.edit); state.edit = null; }, 'Карточка сохранена');
    if (e.target.id === 'doctorForm') run(() => {
      if (!v.fio || !v.room) throw new Error('Заполните ФИО и кабинет');
      const id = DB.insert('doctors', { fio: v.fio, departmentId: Number(v.dep), room: v.room });
      // Новому врачу создаются талоны на будущие даты расписания
      const times = new Map(DB.all('slots').filter(s => s.date >= Logic.today()).map(s => [s.date + s.time, s]));
      times.forEach(s => DB.insert('slots', { doctorId: id, date: s.date, time: s.time }));
    }, 'Врач добавлен');
  });
  $('#view').addEventListener('click', async e => {
    const d = { ...e.target.dataset };
    if (d.status) {
      let text = '';
      if (d.status === 'done') text = await ask('Заключение врача', true);
      if (d.status === 'cancelled') text = await ask('Отменить запись на приём?');
      if (text === null) return;
      run(() => Logic.setStatus(d.id, d.status, state.role, text), 'Статус изменён');
    }
    if (d.edit) { state.edit = Number(d.edit); draw(); }
    if (d.del && await ask('Удалить запись?') !== null) run(() => DB.remove(d.del, d.id), 'Запись удалена');
    if ('reset' in d && await ask('Все изменения будут потеряны. Продолжить?') !== null) run(() => DB.reset(), 'Начальные данные восстановлены');
    if ('print' in d) window.print();
  });

  DB.load();
  draw();
})();
