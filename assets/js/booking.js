/* ============================================================
   booking.js — 체험 프로그램 카드 + 예약 시스템
   ------------------------------------------------------------
   백엔드 없이 동작하는 프런트엔드 예약 시스템입니다.
   신청 내역은 브라우저 localStorage에 저장되며, 서버 연동 지점은
   getReservedSeats() / saveBooking() 두 함수에 표시해 두었습니다.
   ============================================================ */
(function () {
  'use strict';

  /* ------------------------------------------------------------
     1. 데이터
     ------------------------------------------------------------ */

  var CLOSED_WEEKDAY = 2;      // 화요일 정기 휴무 (0=일)
  var MAX_AHEAD_DAYS = 60;     // 예약 가능 기간
  var MIN_PEOPLE = 2;
  var MAX_PEOPLE = 10;
  var STORAGE_KEY = 'hansupul_bookings_v1';

  var PROGRAMS = [
    {
      id: 'pumpkin-tart',
      name: '작지왓 단호박 타르트',
      short: '단호박 타르트 만들기',
      season: '사계절 · 대표 클래스',
      months: null,                       // null = 연중
      desc: '조합원 밭에서 아침에 딴 단호박을 직접 으깨 필링을 만들고, 6호 타르트 한 판을 통째로 구워 갑니다. 반죽은 미리 숙성해 두어 초보도 무리 없습니다.',
      duration: 90,
      price: 32000,
      capacity: 12,
      slots: ['10:30', '14:00', '16:30'],
      teacher: '조합원 고정순 님',
      color: '#e08b3c',
      accent: '#f6e3cd',
      icon: 'pumpkin'
    },
    {
      id: 'omegi-cookie',
      name: '오메기 개역 쿠키',
      short: '오메기떡 & 개역 쿠키',
      season: '사계절 · 아이 동반 추천',
      months: null,
      desc: '좁쌀 반죽을 손으로 치대 오메기떡을 빚고, 남은 반죽에 보리 개역을 섞어 쿠키까지 굽습니다. 손이 많이 가지 않아 아이들과 오시기 좋습니다.',
      duration: 60,
      price: 22000,
      capacity: 14,
      slots: ['11:00', '14:30', '17:00'],
      teacher: '조합원 부영자 님',
      color: '#7c6a4a',
      accent: '#ece5d6',
      icon: 'cookie'
    },
    {
      id: 'tangerine-jam',
      name: '노지 감귤 마멀레이드 & 스콘',
      short: '감귤 마멀레이드 만들기',
      season: '11월 – 3월 한정',
      months: [11, 12, 1, 2, 3],
      desc: '껍질째 쓰는 마멀레이드라 무농약 노지 감귤이 나오는 철에만 엽니다. 두 병 만들어 한 병은 스콘과 함께 드시고 한 병은 가져가세요.',
      duration: 120,
      price: 38000,
      capacity: 10,
      slots: ['10:30', '14:00'],
      teacher: '조합원 김상호 님',
      color: '#e0952b',
      accent: '#f9e7c8',
      icon: 'citrus'
    },
    {
      id: 'strawberry-cake',
      name: '한림 딸기 케이크',
      short: '딸기 생크림 케이크',
      season: '12월 – 4월 한정',
      months: [12, 1, 2, 3, 4],
      desc: '이웃 하우스에서 그날 새벽에 딴 딸기로 1호 생크림 케이크를 올립니다. 인원이 적어 자리가 가장 빨리 찹니다.',
      duration: 100,
      price: 42000,
      capacity: 8,
      slots: ['11:00', '15:00'],
      teacher: '조합원 오미숙 님',
      color: '#c1465a',
      accent: '#f6dbe0',
      icon: 'cake'
    }
  ];

  var ICONS = {
    pumpkin: '<ellipse cx="32" cy="38" rx="22" ry="17" fill="currentColor"/><path d="M14 38c5-10 33-10 38 0" stroke="rgba(0,0,0,.22)" stroke-width="2" fill="none"/><rect x="29" y="16" width="6" height="10" rx="3" fill="#4c6b3f"/><path d="M35 20c6-4 12-2 14 3" stroke="#4c6b3f" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
    cookie: '<circle cx="32" cy="34" r="21" fill="currentColor"/><circle cx="25" cy="28" r="3" fill="rgba(0,0,0,.3)"/><circle cx="38" cy="31" r="2.6" fill="rgba(0,0,0,.3)"/><circle cx="30" cy="42" r="3.2" fill="rgba(0,0,0,.3)"/><circle cx="41" cy="42" r="2.2" fill="rgba(0,0,0,.3)"/>',
    citrus: '<circle cx="32" cy="35" r="20" fill="currentColor"/><g stroke="rgba(255,255,255,.55)" stroke-width="2"><path d="M32 15v40M12 35h40M18 21l28 28M46 21L18 49"/></g><path d="M32 15c4-6 11-6 14-3" stroke="#4c6b3f" stroke-width="3" fill="none" stroke-linecap="round"/>',
    cake: '<path d="M12 40h40v13a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3z" fill="currentColor"/><path d="M12 40c4-9 10-9 14-4s10 5 14 0 8-5 12 4" fill="rgba(255,255,255,.85)"/><circle cx="24" cy="33" r="4" fill="#c1465a"/><circle cx="40" cy="33" r="4" fill="#c1465a"/><circle cx="32" cy="26" r="4.5" fill="#c1465a"/>'
  };

  /* ------------------------------------------------------------
     2. 유틸
     ------------------------------------------------------------ */

  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function toKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function parseKey(key) {
    var p = key.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function today() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function addDays(d, n) {
    var x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }

  function fmtDate(key) {
    var d = parseKey(key);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')';
  }

  function won(n) { return n.toLocaleString('ko-KR') + '원'; }

  function getProgram(id) {
    for (var i = 0; i < PROGRAMS.length; i++) {
      if (PROGRAMS[i].id === id) return PROGRAMS[i];
    }
    return null;
  }

  function inSeason(program, dateKey) {
    if (!program.months) return true;
    return program.months.indexOf(parseKey(dateKey).getMonth() + 1) !== -1;
  }

  /* 문자열 → 안정적인 정수 해시 (데모용 좌석 점유 생성에 사용) */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h;
  }

  /* ------------------------------------------------------------
     3. 저장소
     ------------------------------------------------------------ */

  function loadBookings() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  /* ★ 서버 연동 지점: POST /api/bookings 로 교체하세요. */
  function saveBooking(booking) {
    var list = loadBookings();
    list.push(booking);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      /* 시크릿 모드 등 저장 실패 시에도 예약 신청 자체는 진행 */
    }
    return booking;
  }

  function removeBooking(id) {
    var list = loadBookings().filter(function (b) { return b.id !== id; });
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
  }

  /*
   * ★ 서버 연동 지점: GET /api/availability?program=&date= 로 교체하세요.
   * 지금은 (1) 이 브라우저에 저장된 신청 + (2) 날짜·시간으로 결정되는
   * 데모용 사전 점유 좌석을 더해 잔여석을 계산합니다.
   */
  function getReservedSeats(programId, dateKey, time) {
    var program = getProgram(programId);
    var mine = loadBookings().reduce(function (sum, b) {
      return (b.programId === programId && b.date === dateKey && b.time === time)
        ? sum + b.people : sum;
    }, 0);

    var demo = hash(programId + dateKey + time) % (program.capacity - 1); // 데모 데이터
    return Math.min(program.capacity, mine + demo);
  }

  /* ------------------------------------------------------------
     4. 상태
     ------------------------------------------------------------ */

  var state = {
    programId: null,
    date: null,
    time: null,
    people: MIN_PEOPLE
  };

  /* ------------------------------------------------------------
     5. 체험 프로그램 카드
     ------------------------------------------------------------ */

  function renderClassCards() {
    var grid = document.getElementById('classGrid');
    if (!grid) return;

    grid.innerHTML = PROGRAMS.map(function (p) {
      return '' +
        '<li class="class-card">' +
          '<div class="cc-visual" style="background:' + p.accent + '; color:' + p.color + '">' +
            '<svg viewBox="0 0 64 64" aria-hidden="true">' + ICONS[p.icon] + '</svg>' +
          '</div>' +
          '<div class="cc-body">' +
            '<p class="cc-season">' + p.season + '</p>' +
            '<h3>' + p.name + '</h3>' +
            '<p>' + p.desc + '</p>' +
            '<div class="cc-meta">' +
              '<span>' + p.duration + '분</span>' +
              '<span>최대 ' + p.capacity + '명</span>' +
              '<span>' + p.teacher + '</span>' +
            '</div>' +
            '<div class="cc-foot">' +
              '<span class="cc-price">' + won(p.price) + ' <small>/ 1인</small></span>' +
              '<button type="button" class="cc-book" data-program="' + p.id + '">예약하기</button>' +
            '</div>' +
          '</div>' +
        '</li>';
    }).join('');

    grid.addEventListener('click', function (e) {
      var btn = e.target.closest('.cc-book');
      if (!btn) return;
      selectProgram(btn.getAttribute('data-program'));
      document.getElementById('booking').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /* ------------------------------------------------------------
     6. 프로그램 선택
     ------------------------------------------------------------ */

  function renderProgramPicker() {
    var box = document.getElementById('programPicker');
    if (!box) return;

    box.innerHTML = PROGRAMS.map(function (p) {
      return '' +
        '<button type="button" class="pp-item" role="radio" aria-checked="false" data-program="' + p.id + '">' +
          '<span class="pp-dot" aria-hidden="true"></span>' +
          '<span class="pp-text">' +
            '<b>' + p.short + '</b>' +
            '<small>' + p.duration + '분 · ' + p.season + '</small>' +
          '</span>' +
          '<span class="pp-price">' + won(p.price) + '</span>' +
        '</button>';
    }).join('');

    box.addEventListener('click', function (e) {
      var btn = e.target.closest('.pp-item');
      if (btn) selectProgram(btn.getAttribute('data-program'));
    });
  }

  function selectProgram(id) {
    if (!getProgram(id)) return;
    state.programId = id;
    state.time = null;

    document.querySelectorAll('.pp-item').forEach(function (el) {
      var on = el.getAttribute('data-program') === id;
      el.classList.toggle('is-selected', on);
      el.setAttribute('aria-checked', String(on));
    });

    clearError('program');
    renderSlots();
    renderSummary();
  }

  /* ------------------------------------------------------------
     7. 날짜
     ------------------------------------------------------------ */

  function renderQuickDates() {
    var box = document.getElementById('quickDates');
    var input = document.getElementById('bookDate');
    if (!box || !input) return;

    var start = today();
    input.min = toKey(start);
    input.max = toKey(addDays(start, MAX_AHEAD_DAYS));

    // 휴무일을 뺀 가장 가까운 4일을 빠른 선택 버튼으로
    var picks = [];
    for (var i = 0; i < 14 && picks.length < 4; i++) {
      var d = addDays(start, i);
      if (d.getDay() !== CLOSED_WEEKDAY) picks.push(d);
    }

    box.innerHTML = picks.map(function (d, i) {
      var label = i === 0 ? '오늘' : i === 1 && picks[1].getTime() === addDays(start, 1).getTime() ? '내일'
        : (d.getMonth() + 1) + '/' + d.getDate() + ' (' + WD[d.getDay()] + ')';
      return '<button type="button" class="qd" data-date="' + toKey(d) + '">' + label + '</button>';
    }).join('');

    box.addEventListener('click', function (e) {
      var btn = e.target.closest('.qd');
      if (!btn) return;
      input.value = btn.getAttribute('data-date');
      selectDate(btn.getAttribute('data-date'));
    });

    input.addEventListener('change', function () { selectDate(input.value); });
  }

  function selectDate(key) {
    if (!key) return;
    state.date = key;
    state.time = null;

    document.querySelectorAll('.qd').forEach(function (el) {
      el.classList.toggle('is-selected', el.getAttribute('data-date') === key);
    });

    var err = validateDate(key);
    if (err) setError('date', err); else clearError('date');

    renderSlots();
    renderSummary();
  }

  function validateDate(key) {
    if (!key) return '날짜를 선택해 주세요.';
    var d = parseKey(key);
    if (isNaN(d.getTime())) return '날짜 형식이 올바르지 않습니다.';
    if (d < today()) return '지난 날짜는 예약할 수 없습니다.';
    if (d > addDays(today(), MAX_AHEAD_DAYS)) return '예약은 오늘부터 ' + MAX_AHEAD_DAYS + '일 이내까지 가능합니다.';
    if (d.getDay() === CLOSED_WEEKDAY) return '화요일은 정기 휴무입니다. 다른 날짜를 선택해 주세요.';
    return null;
  }

  /* ------------------------------------------------------------
     8. 시간 슬롯
     ------------------------------------------------------------ */

  function renderSlots() {
    var grid = document.getElementById('slotGrid');
    if (!grid) return;

    if (!state.programId || !state.date) {
      grid.innerHTML = '<p class="slot-empty">프로그램과 날짜를 먼저 선택해 주세요.</p>';
      return;
    }
    if (validateDate(state.date)) {
      grid.innerHTML = '<p class="slot-empty">예약할 수 있는 날짜를 먼저 선택해 주세요.</p>';
      return;
    }

    var program = getProgram(state.programId);

    if (!inSeason(program, state.date)) {
      grid.innerHTML = '<p class="slot-empty">‘' + program.name + '’은(는) ' + program.season +
        ' 운영합니다. 다른 날짜나 프로그램을 선택해 주세요.</p>';
      return;
    }

    var isToday = state.date === toKey(today());
    var now = new Date();

    grid.innerHTML = program.slots.map(function (t) {
      var left = program.capacity - getReservedSeats(program.id, state.date, t);
      var passed = isToday && (Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) <= now.getHours() * 60 + now.getMinutes() + 60);
      var full = left < MIN_PEOPLE;
      var note = passed ? '마감' : full ? '예약 마감' : '잔여 ' + left + '석';

      return '<button type="button" class="slot' + (left <= 3 && !full && !passed ? ' is-low' : '') + '"' +
        ' data-time="' + t + '" data-left="' + left + '"' + (passed || full ? ' disabled' : '') + '>' +
        '<b>' + t + '</b><small>' + note + '</small></button>';
    }).join('');

    if (!grid.querySelector('.slot:not(:disabled)')) {
      grid.insertAdjacentHTML('beforeend',
        '<p class="slot-empty">이 날은 남은 자리가 없습니다. 다른 날짜를 선택해 주세요.</p>');
    }

    grid.querySelectorAll('.slot').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.time = btn.getAttribute('data-time');
        grid.querySelectorAll('.slot').forEach(function (b) {
          b.classList.toggle('is-selected', b === btn);
        });
        clearError('slot');
        capPeopleToSlot();
        renderSummary();
      });
    });
  }

  function seatsLeft() {
    if (!state.programId || !state.date || !state.time) return null;
    var program = getProgram(state.programId);
    return program.capacity - getReservedSeats(program.id, state.date, state.time);
  }

  function capPeopleToSlot() {
    var left = seatsLeft();
    if (left !== null && state.people > left) {
      state.people = Math.max(MIN_PEOPLE, left);
      renderPeople();
    }
    updatePeopleHelp();
  }

  /* ------------------------------------------------------------
     9. 인원
     ------------------------------------------------------------ */

  function renderPeople() {
    var out = document.getElementById('peopleOut');
    if (out) out.textContent = String(state.people);

    var left = seatsLeft();
    var max = Math.min(MAX_PEOPLE, left === null ? MAX_PEOPLE : left);
    var minus = document.getElementById('minusBtn');
    var plus = document.getElementById('plusBtn');
    if (minus) minus.disabled = state.people <= MIN_PEOPLE;
    if (plus) plus.disabled = state.people >= max;
  }

  function updatePeopleHelp() {
    var help = document.getElementById('peopleHelp');
    if (!help) return;
    var left = seatsLeft();
    help.textContent = left === null
      ? '최소 ' + MIN_PEOPLE + '명부터 예약할 수 있습니다.'
      : '최소 ' + MIN_PEOPLE + '명 · 이 시간대에 남은 자리 ' + left + '석';
  }

  function bindPeople() {
    var minus = document.getElementById('minusBtn');
    var plus = document.getElementById('plusBtn');
    if (minus) minus.addEventListener('click', function () {
      state.people = Math.max(MIN_PEOPLE, state.people - 1);
      renderPeople(); renderSummary(); clearError('people');
    });
    if (plus) plus.addEventListener('click', function () {
      var left = seatsLeft();
      var max = Math.min(MAX_PEOPLE, left === null ? MAX_PEOPLE : left);
      state.people = Math.min(max, state.people + 1);
      renderPeople(); renderSummary(); clearError('people');
    });
    renderPeople();
  }

  /* ------------------------------------------------------------
     10. 요약
     ------------------------------------------------------------ */

  function renderSummary() {
    var program = state.programId ? getProgram(state.programId) : null;
    var set = function (id, text) {
      var el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    set('sumProgram', program ? program.name : '—');
    set('sumDate', state.date && !validateDate(state.date) ? fmtDate(state.date) : '—');
    set('sumTime', state.time || '—');
    set('sumPeople', program ? state.people + '명' : '—');
    set('sumDuration', program ? program.duration + '분' : '—');
    set('sumTotal', program ? won(program.price * state.people) : '0원');

    renderPeople();
    updatePeopleHelp();
  }

  /* ------------------------------------------------------------
     11. 검증 · 제출
     ------------------------------------------------------------ */

  function setError(key, msg) {
    var el = document.getElementById('err-' + key);
    if (el) el.textContent = msg;
    var step = el && el.closest('.step');
    if (step) step.classList.add('has-error');
  }

  function clearError(key) {
    var el = document.getElementById('err-' + key);
    if (el) el.textContent = '';
    var step = el && el.closest('.step');
    if (step && !step.querySelector('.field-error:not(:empty)')) step.classList.remove('has-error');
  }

  function normalizePhone(v) { return v.replace(/[^0-9]/g, ''); }

  function makeCode(dateKey) {
    var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    var tail = '';
    for (var i = 0; i < 3; i++) tail += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'HJ-' + dateKey.replace(/-/g, '').slice(2) + '-' + tail;
  }

  function handleSubmit(e) {
    e.preventDefault();

    ['program', 'date', 'slot', 'people', 'agree'].forEach(clearError);

    var name = document.getElementById('bookName');
    var phone = document.getElementById('bookPhone');
    var memo = document.getElementById('bookMemo');
    var agree = document.getElementById('bookAgree');

    var firstBad = null;
    var fail = function (key, msg, el) {
      setError(key, msg);
      if (!firstBad) firstBad = el || document.getElementById('err-' + key);
    };

    if (!state.programId) fail('program', '프로그램을 선택해 주세요.');

    var dateErr = validateDate(state.date);
    if (dateErr) fail('date', dateErr, document.getElementById('bookDate'));

    if (state.programId && state.date && !dateErr && !inSeason(getProgram(state.programId), state.date)) {
      fail('date', '선택하신 프로그램은 ' + getProgram(state.programId).season + ' 운영합니다.');
    }

    if (!state.time) fail('slot', '시간을 선택해 주세요.');

    if (state.people < MIN_PEOPLE) fail('people', '최소 ' + MIN_PEOPLE + '명부터 예약할 수 있습니다.');

    var left = seatsLeft();
    if (state.time && left !== null && state.people > left) {
      fail('people', '이 시간대에 남은 자리는 ' + left + '석입니다.');
    }

    if (!name.value.trim()) fail('agree', '예약자 이름을 입력해 주세요.', name);
    else if (!/^[0-9]{9,11}$/.test(normalizePhone(phone.value))) fail('agree', '연락처를 010-0000-0000 형식으로 입력해 주세요.', phone);
    else if (!agree.checked) fail('agree', '개인정보 수집·이용에 동의해 주세요.', agree);

    if (firstBad) {
      firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof firstBad.focus === 'function') firstBad.focus({ preventScroll: true });
      return;
    }

    var program = getProgram(state.programId);
    var booking = {
      id: makeCode(state.date),
      programId: program.id,
      programName: program.name,
      date: state.date,
      time: state.time,
      people: state.people,
      total: program.price * state.people,
      name: name.value.trim(),
      phone: phone.value.trim(),
      memo: memo.value.trim(),
      createdAt: new Date().toISOString(),
      status: '확정 대기'
    };

    saveBooking(booking);
    showDone(booking);
    resetForm();
    renderMyBookings();
  }

  function resetForm() {
    var form = document.getElementById('bookingForm');
    if (form) form.reset();
    state.time = null;
    state.people = MIN_PEOPLE;
    document.querySelectorAll('.slot').forEach(function (b) { b.classList.remove('is-selected'); });
    renderSlots();
    renderSummary();
  }

  /* ------------------------------------------------------------
     12. 완료 모달
     ------------------------------------------------------------ */

  function showDone(b) {
    var modal = document.getElementById('doneModal');
    if (!modal) return;

    document.getElementById('doneCode').textContent = b.id;
    document.getElementById('doneList').innerHTML =
      '<div><dt>프로그램</dt><dd>' + b.programName + '</dd></div>' +
      '<div><dt>일시</dt><dd>' + fmtDate(b.date) + ' ' + b.time + '</dd></div>' +
      '<div><dt>인원</dt><dd>' + b.people + '명</dd></div>' +
      '<div><dt>예약자</dt><dd>' + b.name + '</dd></div>' +
      '<div><dt>결제 예정</dt><dd>' + won(b.total) + '</dd></div>';

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    document.getElementById('doneClose').focus();
  }

  function closeDone() {
    var modal = document.getElementById('doneModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  function bindModal() {
    var modal = document.getElementById('doneModal');
    var close = document.getElementById('doneClose');
    if (close) close.addEventListener('click', closeDone);
    if (modal) modal.addEventListener('click', function (e) { if (e.target === modal) closeDone(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDone(); });
  }

  /* ------------------------------------------------------------
     13. 내 예약 내역
     ------------------------------------------------------------ */

  function renderMyBookings() {
    var box = document.getElementById('myBookings');
    var list = document.getElementById('myBookingList');
    if (!box || !list) return;

    var items = loadBookings().sort(function (a, b) {
      return (a.date + a.time).localeCompare(b.date + b.time);
    });

    box.hidden = items.length === 0;

    list.innerHTML = items.map(function (b) {
      var past = parseKey(b.date) < today();
      return '' +
        '<li class="mb-item">' +
          '<span class="mb-code">' + b.id + '</span>' +
          '<span class="mb-main">' +
            '<b>' + b.programName + '</b>' +
            '<small>' + fmtDate(b.date) + ' ' + b.time + ' · ' + b.people + '명 · ' + won(b.total) +
              (past ? ' · 이용 완료' : ' · ' + b.status) + '</small>' +
          '</span>' +
          '<button type="button" class="mb-cancel" data-id="' + b.id + '">' + (past ? '내역 삭제' : '취소') + '</button>' +
        '</li>';
    }).join('');

    list.querySelectorAll('.mb-cancel').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        if (!window.confirm('예약 ' + id + ' 을(를) 취소하시겠습니까?\n이용 3일 전까지는 전액 환불됩니다.')) return;
        removeBooking(id);
        renderMyBookings();
        renderSlots();
      });
    });
  }

  /* ------------------------------------------------------------
     14. 초기화
     ------------------------------------------------------------ */

  function init() {
    renderClassCards();
    renderProgramPicker();
    renderQuickDates();
    bindPeople();
    bindModal();
    renderSummary();
    renderMyBookings();

    var form = document.getElementById('bookingForm');
    if (form) form.addEventListener('submit', handleSubmit);

    // 연락처 자동 하이픈
    var phone = document.getElementById('bookPhone');
    if (phone) {
      phone.addEventListener('input', function () {
        var v = normalizePhone(phone.value).slice(0, 11);
        if (v.length > 7) v = v.slice(0, 3) + '-' + v.slice(3, 7) + '-' + v.slice(7);
        else if (v.length > 3) v = v.slice(0, 3) + '-' + v.slice(3);
        phone.value = v;
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
