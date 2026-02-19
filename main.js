const STORAGE_KEY = 'routine_v3';
const COLORS = ['#ff6b6b','#ff9f43','#feca57','#1dd1a1','#54a0ff','#a29bfe','#fd79a8','#00d2d3'];
const ICONS  = ['🏃','📚','💧','🧘','💪','🥗','😴','✍️','🎯','🎵','🌿','💊','☕','🎨','🐾','🧹'];

let selectedColor = COLORS[0];
let selectedIcon  = ICONS[0];
let calYear, calMonth;

// ── Storage ───────────────────────────────────────────
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

function dateToStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
}

function pad(n) { return String(n).padStart(2,'0'); }

// In-memory fallback when localStorage is unavailable
let _memStore = null;

function storageOK() {
  try {
    localStorage.setItem('__test__', '1');
    localStorage.removeItem('__test__');
    return true;
  } catch { return false; }
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return _memStore || { habits: [], lastDate: null, history: {} };
    const d = JSON.parse(raw);
    if (!d.history) d.history = {};
    return d;
  } catch {
    return _memStore || { habits: [], lastDate: null, history: {} };
  }
}

function save(data) {
  _memStore = data;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage unavailable — data lives in _memStore for this session
  }
}

function liveSnap(data) {
  return {
    total: data.habits.length,
    done: data.habits.filter(h => h.done).length,
    habits: data.habits.map(h => ({ name: h.name, done: h.done, color: h.color, icon: h.icon }))
  };
}

function snapshotToday(data) {
  if (data.habits.length > 0) {
    data.history[todayStr()] = liveSnap(data);
  }
}

function resetIfNewDay(data) {
  const today = todayStr();
  if (data.lastDate && data.lastDate !== today) {
    if (data.habits.length > 0) {
      data.history[data.lastDate] = {
        total: data.habits.length,
        done: data.habits.filter(h => h.done).length,
        habits: data.habits.map(h => ({ name: h.name, done: h.done, color: h.color, icon: h.icon }))
      };
    }
    data.habits.forEach(h => {
      h.streak = h.done ? (h.streak || 0) + 1 : 0;
      h.done = false;
    });
  }
  data.lastDate = today;
  save(data);
}

// ── TODAY ─────────────────────────────────────────────
function renderWeekStrip(data) {
  const strip = document.getElementById('week-strip');
  strip.innerHTML = '';
  const DAYS = ['일','월','화','수','목','금','토'];
  const now = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const ds = dateToStr(d);
    const isToday = ds === todayStr();
    const rec = isToday ? liveSnap(data) : data.history[ds];
    const pct = rec && rec.total > 0 ? rec.done / rec.total : 0;

    const item = document.createElement('div');
    item.className = 'strip-item' + (isToday ? ' today' : '');

    const dayEl = document.createElement('span');
    dayEl.className = 'strip-day';
    dayEl.textContent = DAYS[d.getDay()];

    const circle = document.createElement('div');
    circle.className = 'strip-circle';
    if (pct >= 1) { circle.classList.add('done-full'); }
    else if (pct > 0) { circle.classList.add('done-part'); }
    circle.textContent = d.getDate();

    item.append(dayEl, circle);
    strip.appendChild(item);
  }
}

function renderTodayProgress(data) {
  const el = document.getElementById('today-progress');
  const total = data.habits.length;
  const done = data.habits.filter(h => h.done).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  el.innerHTML = `
    <div>
      <div class="prog-count">${done}<span style="font-size:1rem;opacity:.7">/${total}</span></div>
      <div class="prog-text">오늘 완료</div>
    </div>
    <div class="prog-bar-wrap"><div class="prog-bar" style="width:${pct}%"></div></div>
    <div class="prog-pct">${pct}%</div>
  `;
}

function renderToday(data) {
  renderWeekStrip(data);
  renderTodayProgress(data);

  const list = document.getElementById('today-list');
  const empty = document.getElementById('empty-today');
  list.innerHTML = '';

  if (data.habits.length === 0) { empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  data.habits.forEach((habit, i) => {
    const li = document.createElement('li');
    li.className = 'today-item' + (habit.done ? ' done' : '');

    const icon = document.createElement('div');
    icon.className = 'habit-icon';
    icon.style.background = habit.color || COLORS[i % COLORS.length];
    icon.textContent = habit.icon || '✓';

    const info = document.createElement('div');
    info.className = 'habit-info';

    const name = document.createElement('div');
    name.className = 'habit-title';
    name.textContent = habit.name;

    const sub = document.createElement('div');
    sub.className = 'habit-sub';
    sub.textContent = habit.streak > 0 ? `🔥 ${habit.streak}일 연속` : '매일';

    info.append(name, sub);

    const chk = document.createElement('button');
    chk.className = 'check-btn' + (habit.done ? ' checked' : '');
    chk.style.background = habit.done ? (habit.color || COLORS[i % COLORS.length]) : '';
    chk.innerHTML = habit.done ? '✓' : '';
    chk.addEventListener('click', () => {
      data.habits[i].done = !data.habits[i].done;
      snapshotToday(data);
      save(data);
      renderToday(data);
    });

    li.append(icon, info, chk);
    list.appendChild(li);
  });
}

// ── ROUTINES ──────────────────────────────────────────
function renderRoutines(data) {
  const container = document.getElementById('routine-list');
  const empty = document.getElementById('empty-routines');
  container.innerHTML = '';

  if (data.habits.length === 0) { empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  const DAYS = ['일','월','화','수','목','금','토'];
  const now = new Date();

  data.habits.forEach((habit, i) => {
    const card = document.createElement('div');
    card.className = 'routine-card';

    // Header
    const header = document.createElement('div');
    header.className = 'routine-card-header';

    const icon = document.createElement('div');
    icon.className = 'habit-icon sm';
    icon.style.background = habit.color || COLORS[i % COLORS.length];
    icon.textContent = habit.icon || '✓';

    const info = document.createElement('div');
    info.style.flex = '1';
    const nm = document.createElement('div');
    nm.className = 'routine-name';
    nm.textContent = habit.name;
    const fr = document.createElement('div');
    fr.className = 'routine-freq';
    fr.textContent = '매일';
    info.append(nm, fr);

    const del = document.createElement('button');
    del.className = 'del-btn';
    del.textContent = '×';
    del.addEventListener('click', () => {
      data.habits.splice(i, 1);
      snapshotToday(data);
      save(data);
      renderRoutines(data);
      renderToday(data);
    });

    header.append(icon, info, del);

    // 7-day row
    const dayRow = document.createElement('div');
    dayRow.className = 'day-row';

    for (let j = 6; j >= 0; j--) {
      const d = new Date(now);
      d.setDate(now.getDate() - j);
      const ds = dateToStr(d);
      const isToday = ds === todayStr();
      const rec = isToday
        ? { habits: data.habits.map(h => ({ name: h.name, done: h.done })) }
        : data.history[ds];
      const habRec = rec?.habits?.find(h => h.name === habit.name);
      const done = habRec?.done || false;

      const cell = document.createElement('div');
      cell.className = 'day-cell';

      const lbl = document.createElement('span');
      lbl.className = 'day-lbl';
      lbl.textContent = DAYS[d.getDay()];

      const circ = document.createElement('div');
      circ.className = 'day-circle' + (done ? ' done' : '') + (isToday ? ' today-ring' : '');
      if (done) circ.style.background = habit.color || COLORS[i % COLORS.length];
      circ.textContent = d.getDate();

      cell.append(lbl, circ);
      dayRow.appendChild(cell);
    }

    // Progress bar
    const pct = getMonthlyPct(habit, data);
    const progRow = document.createElement('div');
    progRow.className = 'routine-prog-row';

    const pctEl = document.createElement('span');
    pctEl.className = 'routine-pct';
    pctEl.textContent = `${pct}%`;

    const track = document.createElement('div');
    track.className = 'routine-bar-track';
    const fill = document.createElement('div');
    fill.className = 'routine-bar-fill';
    fill.style.width = `${pct}%`;
    fill.style.background = habit.color || COLORS[i % COLORS.length];
    track.appendChild(fill);

    progRow.append(pctEl, track);
    card.append(header, dayRow, progRow);
    container.appendChild(card);
  });
}

function getMonthlyPct(habit, data) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  let done = 0;
  for (let d = 1; d <= now.getDate(); d++) {
    const ds = `${y}-${pad(m+1)}-${pad(d)}`;
    const isToday = ds === todayStr();
    const rec = isToday
      ? { habits: data.habits.map(h => ({ name: h.name, done: h.done })) }
      : data.history[ds];
    if (rec?.habits?.find(h => h.name === habit.name)?.done) done++;
  }
  return Math.round((done / now.getDate()) * 100);
}

// ── CALENDAR ──────────────────────────────────────────
function rateLevel(rec) {
  if (!rec || rec.total === 0) return 0;
  const r = rec.done / rec.total;
  if (r === 0) return 0;
  if (r < 0.34) return 1;
  if (r < 0.67) return 2;
  if (r < 1)    return 3;
  return 4;
}

function renderCalendar(data) {
  const grid = document.getElementById('cal-grid');
  document.getElementById('cal-title').textContent = `${calYear}년 ${calMonth + 1}월`;
  grid.innerHTML = '';

  const today = todayStr();
  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const days = new Date(calYear, calMonth + 1, 0).getDate();

  for (let i = 0; i < firstDay; i++) {
    const b = document.createElement('div');
    b.className = 'cal-cell empty';
    grid.appendChild(b);
  }

  for (let d = 1; d <= days; d++) {
    const ds = `${calYear}-${pad(calMonth+1)}-${pad(d)}`;
    const isToday = ds === today;
    const rec = isToday ? liveSnap(data) : data.history[ds];
    const lv = rateLevel(rec);

    const cell = document.createElement('div');
    cell.className = `cal-cell l${lv}${isToday ? ' today' : ''}`;

    const num = document.createElement('span');
    num.className = 'cal-num';
    num.textContent = d;
    cell.appendChild(num);

    if (rec && rec.total > 0) {
      cell.style.cursor = 'pointer';
      cell.addEventListener('click', () => openDayModal(ds, rec));
    }

    grid.appendChild(cell);
  }
}

// ── STATS ─────────────────────────────────────────────
function renderStats(data) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  let total = 0, done = 0;

  for (let d = 1; d <= now.getDate(); d++) {
    const ds = `${y}-${pad(m+1)}-${pad(d)}`;
    const rec = ds === todayStr() ? liveSnap(data) : data.history[ds];
    if (rec && rec.total > 0) { total += rec.total; done += rec.done; }
  }

  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const C = 2 * Math.PI * 50;
  const ring = document.getElementById('ring-fg');
  ring.style.strokeDasharray = C;
  ring.style.strokeDashoffset = C * (1 - pct / 100);
  document.getElementById('ring-label').textContent = `${pct}%`;

  // total completed days
  let completedDays = Object.values(data.history).filter(r => r.done > 0).length;
  if (data.habits.some(h => h.done)) completedDays++;
  document.getElementById('stats-total').textContent = completedDays;

  // max streak
  const maxStreak = data.habits.reduce((mx, h) => Math.max(mx, h.streak || 0), 0);
  document.getElementById('stats-streak').textContent = maxStreak;
  document.getElementById('stats-habits').textContent = data.habits.length;

  // Bar chart — last 6 months
  const barChart = document.getElementById('bar-chart');
  barChart.innerHTML = '';
  const MONTHS = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];

  for (let i = 5; i >= 0; i--) {
    const date = new Date(y, m - i, 1);
    const my = date.getFullYear(), mm = date.getMonth();
    const daysInM = new Date(my, mm + 1, 0).getDate();
    const lastDay = (my === y && mm === m) ? now.getDate() : daysInM;
    let mT = 0, mD = 0;
    for (let d = 1; d <= lastDay; d++) {
      const ds = `${my}-${pad(mm+1)}-${pad(d)}`;
      const rec = ds === todayStr() ? liveSnap(data) : data.history[ds];
      if (rec && rec.total > 0) { mT += rec.total; mD += rec.done; }
    }
    const mp = mT > 0 ? Math.round((mD / mT) * 100) : 0;

    const item = document.createElement('div');
    item.className = 'bar-item';
    const track = document.createElement('div');
    track.className = 'bar-track';
    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    fill.style.height = `${mp}%`;
    const lbl = document.createElement('div');
    lbl.className = 'bar-label';
    lbl.textContent = MONTHS[mm];
    track.appendChild(fill);
    item.append(track, lbl);
    barChart.appendChild(item);
  }
}

// ── DAY MODAL ─────────────────────────────────────────
function openDayModal(ds, rec) {
  const [y, m, d] = ds.split('-');
  document.getElementById('day-title').textContent =
    `${y}년 ${parseInt(m)}월 ${parseInt(d)}일`;

  const pct = Math.round((rec.done / rec.total) * 100);
  let html = `<div class="day-summary">${rec.done} / ${rec.total} 완료
    <span class="day-pct">${pct}%</span></div>
    <ul class="day-habit-list">`;
  rec.habits.forEach(h => {
    html += `<li class="${h.done ? 'done' : ''}">
      <div class="day-icon" style="background:${h.color||'#6c63ff'}">${h.icon||'✓'}</div>
      <span>${h.name}</span>
      <span class="day-check">${h.done ? '✓' : '○'}</span>
    </li>`;
  });
  html += '</ul>';
  document.getElementById('day-body').innerHTML = html;
  document.getElementById('modal-day').classList.add('visible');
}

function closeDayModal() {
  document.getElementById('modal-day').classList.remove('visible');
}

// ── TABS ──────────────────────────────────────────────
function switchTab(tab) {
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById(`pane-${tab}`).classList.add('active');
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');

  const titles = { today:'오늘', routines:'루틴', calendar:'캘린더', stats:'통계' };
  document.getElementById('header-title').textContent = titles[tab];

  const data = load();
  if (tab === 'today')    renderToday(data);
  else if (tab === 'routines')  renderRoutines(data);
  else if (tab === 'calendar')  renderCalendar(data);
  else if (tab === 'stats')     renderStats(data);
}

// ── ADD MODAL ─────────────────────────────────────────
function openAddModal() {
  document.getElementById('add-name').value = '';
  document.getElementById('modal-add').classList.add('visible');
  setTimeout(() => document.getElementById('add-name').focus(), 350);
}

function closeAddModal() {
  document.getElementById('modal-add').classList.remove('visible');
}

// ── INIT ──────────────────────────────────────────────
function showStorageWarning() {
  const banner = document.createElement('div');
  banner.id = 'storage-warn';
  banner.innerHTML = `
    ⚠️ 이 환경에서는 데이터가 새로고침 시 사라져요.
    <a href="javascript:void(0)" id="warn-close" style="margin-left:10px;font-weight:700;color:inherit;">✕</a>`;
  document.querySelector('.app').prepend(banner);
  document.getElementById('warn-close').addEventListener('click', () => banner.remove());
}

function init() {
  if (!storageOK()) showStorageWarning();

  const now = new Date();
  calYear  = now.getFullYear();
  calMonth = now.getMonth();

  document.getElementById('header-date').textContent =
    now.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });

  const data = load();
  resetIfNewDay(data);
  renderToday(data);

  // Color picker
  const cp = document.getElementById('color-picker');
  COLORS.forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'color-swatch' + (c === selectedColor ? ' selected' : '');
    btn.style.background = c;
    btn.addEventListener('click', () => {
      selectedColor = c;
      cp.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
      btn.classList.add('selected');
    });
    cp.appendChild(btn);
  });

  // Icon picker
  const ip = document.getElementById('icon-picker');
  ICONS.forEach(ic => {
    const btn = document.createElement('button');
    btn.className = 'icon-swatch' + (ic === selectedIcon ? ' selected' : '');
    btn.textContent = ic;
    btn.addEventListener('click', () => {
      selectedIcon = ic;
      ip.querySelectorAll('.icon-swatch').forEach(s => s.classList.remove('selected'));
      btn.classList.add('selected');
    });
    ip.appendChild(btn);
  });

  // FAB & add modal
  document.getElementById('fab-add').addEventListener('click', openAddModal);
  document.getElementById('add-cancel').addEventListener('click', closeAddModal);
  document.getElementById('modal-add').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeAddModal();
  });

  document.getElementById('add-confirm').addEventListener('click', () => {
    const name = document.getElementById('add-name').value.trim();
    if (!name) return;
    const d = load();
    d.habits.push({ name, color: selectedColor, icon: selectedIcon, done: false, streak: 0 });
    snapshotToday(d);
    save(d);
    closeAddModal();
    renderRoutines(d);
    renderToday(d);
  });

  document.getElementById('add-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('add-confirm').click();
  });

  // Day modal
  document.getElementById('day-close').addEventListener('click', closeDayModal);
  document.getElementById('modal-day').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeDayModal();
  });

  // Calendar nav
  document.getElementById('cal-prev').addEventListener('click', () => {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderCalendar(load());
  });
  document.getElementById('cal-next').addEventListener('click', () => {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendar(load());
  });

  // Tab nav
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

init();
