/* ============================================================
   booking.js — 체험 프로그램 카드 + 예약 시스템
   ------------------------------------------------------------
   assets/js/config.js 의 bookingEndpoint 가 설정돼 있으면 구글 시트
   (Apps Script 웹앱)에 예약을 기록하고 잔여석을 실시간으로 읽어옵니다.
   비어 있으면 이 브라우저의 localStorage 에만 저장하는 오프라인 모드로
   동작해, 배포 전에도 페이지가 그대로 작동합니다.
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
      id: 'pumpkin-jireum',
      name: '작지왓 단호박 지름떡',
      short: '단호박 지름떡 지지기',
      season: '사계절 · 대표 클래스',
      months: null,                       // null = 연중 운영
      desc: '찹쌀에 단호박을 섞어 반죽하고, 나무 떡본으로 꽃무늬를 찍어 기름에 지집니다. 떡본 누르는 힘 조절이 전부라 처음 오셔도 30분이면 손에 익습니다. 여섯 쪽 부쳐 갑니다.',
      duration: 60,
      price: 25000,
      capacity: 12,
      slots: ['10:30', '14:00', '16:30'],
      teacher: '조합원 고정순 님',
      color: '#d9a13c',
      accent: '#f6e9d2',
      icon: 'jireum'
    },
    {
      id: 'pumpkin-sangae',
      name: '단호박 상애떡 (술빵)',
      short: '단호박 상애떡 찌기',
      season: '사계절 · 오전·이른오후만',
      months: null,
      desc: '전날 담가 둔 막걸리 발효 반죽을 받아 치대고, 단호박을 올려 쪄냅니다. 찌는 20분 동안 발효가 무엇인지, 왜 제주에서는 이스트 대신 술을 썼는지 들으실 수 있습니다.',
      duration: 90,
      price: 30000,
      capacity: 10,
      slots: ['10:30', '14:00'],          // 발효·찜 일정상 두 타임만
      teacher: '조합원 부영자 님',
      color: '#c98f3f',
      accent: '#f4e7d0',
      icon: 'sangae'
    },
    {
      id: 'buckwheat-levain',
      name: '구덕 메밀 르뱅쿠키',
      short: '메밀 르뱅쿠키 굽기',
      season: '사계절 · 아이 동반 추천',
      months: null,
      desc: '한림 메밀가루와 천연발효종으로 반죽해 큼직하게 굽습니다. 반죽은 하루 숙성해 둔 것을 쓰고, 오늘 만든 반죽은 다음 날 택배로 보내드립니다. 여섯 개 구워 갑니다.',
      duration: 80,
      price: 28000,
      capacity: 14,
      slots: ['11:00', '14:30', '16:00'],
      teacher: '조합원 김상호 님',
      color: '#7c6a4a',
      accent: '#ece4d4',
      icon: 'cookie'
    },
    {
      id: 'pumpkin-injeolmi',
      name: '몽생이 단호박 인절미',
      short: '단호박 인절미 치기',
      season: '사계절 · 가장 짧은 클래스',
      months: null,
      desc: '찐 찹쌀을 절구에 넣고 번갈아 칩니다. 팔이 좀 아프지만 제일 재미있다는 후기가 많습니다. 다 치면 보리 개역에 굴려 열두 조각으로 썰어 포장합니다.',
      duration: 50,
      price: 22000,
      capacity: 14,
      slots: ['11:00', '14:30', '16:30'],
      teacher: '조합원 오미숙 님',
      color: '#92b274',
      accent: '#e6ecdd',
      icon: 'injeolmi'
    }
  ];

  var ICONS = {
    /* 지름떡 — 꽃무늬 떡본을 찍은 둥근 전 */
    jireum: '<circle cx="32" cy="34" r="20" fill="currentColor"/>' +
            '<g fill="rgba(255,255,255,.45)"><circle cx="32" cy="34" r="5"/>' +
            '<ellipse cx="32" cy="22" rx="3.4" ry="5"/><ellipse cx="32" cy="46" rx="3.4" ry="5"/>' +
            '<ellipse cx="20" cy="34" rx="5" ry="3.4"/><ellipse cx="44" cy="34" rx="5" ry="3.4"/></g>',
    /* 상애떡 — 김 오르는 찐빵 */
    sangae: '<path d="M14 44c0-11 8-19 18-19s18 8 18 19z" fill="currentColor"/>' +
            '<rect x="11" y="44" width="42" height="6" rx="3" fill="currentColor" opacity=".6"/>' +
            '<g stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".55">' +
            '<path d="M25 18c-2-3 2-5 0-8M32 16c-2-3 2-5 0-8M39 18c-2-3 2-5 0-8"/></g>',
    /* 르뱅쿠키 */
    cookie: '<circle cx="32" cy="34" r="21" fill="currentColor"/>' +
            '<circle cx="25" cy="28" r="3" fill="rgba(0,0,0,.28)"/><circle cx="38" cy="31" r="2.6" fill="rgba(0,0,0,.28)"/>' +
            '<circle cx="30" cy="42" r="3.2" fill="rgba(0,0,0,.28)"/><circle cx="41" cy="42" r="2.2" fill="rgba(0,0,0,.28)"/>',
    /* 인절미 — 개역 묻힌 네모 떡 두 조각 */
    injeolmi: '<rect x="12" y="26" width="22" height="18" rx="4" fill="currentColor"/>' +
              '<rect x="32" y="32" width="20" height="17" rx="4" fill="currentColor" opacity=".72"/>' +
              '<g fill="rgba(255,255,255,.5)"><circle cx="18" cy="32" r="1.5"/><circle cx="27" cy="37" r="1.5"/>' +
              '<circle cx="21" cy="40" r="1.5"/><circle cx="39" cy="38" r="1.5"/><circle cx="46" cy="43" r="1.5"/></g>'
  };

  /* ------------------------------------------------------------
     2. 유틸
     ------------------------------------------------------------ */

  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function toKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function parseKey(key) {
    var p = String(key).split('-');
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

  function digits(v) { return String(v || '').replace(/[^0-9]/g, ''); }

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

  /* 문자열 → 안정적인 정수 해시 (오프라인 모드의 데모용 좌석 점유에만 사용) */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h;
  }

  /* ------------------------------------------------------------
     3. 백엔드 연동 (구글 시트 / Apps Script 웹앱)
     ------------------------------------------------------------ */

  var CFG = window.HANSUPUL_CONFIG || {};
  var ENDPOINT = String(CFG.bookingEndpoint || '').trim();
  var SHOP_PHONE = String(CFG.phone || '').trim();
  var REMOTE = ENDPOINT !== '';
  var NET_TIMEOUT = 12000;

  /* Apps Script 웹앱이 아닌 자체 프록시를 써도 되므로 형식은 경고만 합니다 */
  if (REMOTE && !/^https?:\/\/[^\s]+$/.test(ENDPOINT)) {
    console.warn('[한수풀작지왓] config.js 의 bookingEndpoint 가 URL 형식이 아닙니다: ' + ENDPOINT);
  } else if (/\/dev$/.test(ENDPOINT)) {
    console.warn('[한수풀작지왓] bookingEndpoint 가 /dev 로 끝납니다. ' +
      '/dev 주소는 로그인한 본인만 열 수 있어 방문자 예약이 실패합니다. ' +
      '배포 후 나오는 /exec 주소를 넣어주세요.');
  }

  function fetchJSON(url, opts) {
    var ctrl = window.AbortController ? new AbortController() : null;
    if (ctrl) opts.signal = ctrl.signal;
    var timer = window.setTimeout(function () { if (ctrl) ctrl.abort(); }, NET_TIMEOUT);
    var clear = function (v) { window.clearTimeout(timer); return v; };

    return fetch(url, opts)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(clear, function (err) { clear(); throw err; });
  }

  function apiGet(params) {
    var qs = Object.keys(params).map(function (k) {
      return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
    }).join('&');
    return fetchJSON(ENDPOINT + '?' + qs, { method: 'GET', redirect: 'follow' });
  }

  function apiPost(payload) {
    return fetchJSON(ENDPOINT, {
      method: 'POST',
      /* text/plain 이면 CORS 사전 요청(OPTIONS)이 생기지 않습니다.
         Apps Script 웹앱은 OPTIONS 를 처리하지 못하므로 이 헤더가 중요합니다. */
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    });
  }

  /* ---- 잔여석 캐시 ---------------------------------------- */

  var AVAIL_TTL = 45000;
  var availCache = {};          // 'programId|date' → { at: ms, left: {'10:30': 8, …} }

  function availKey(p, d) { return p + '|' + d; }
  function cachedAvail(p, d) { var h = availCache[availKey(p, d)]; return h ? h.left : null; }
  function isFresh(p, d) { var h = availCache[availKey(p, d)]; return !!h && (Date.now() - h.at) <= AVAIL_TTL; }
  function invalidateAvail(p, d) { delete availCache[availKey(p, d)]; }

  function storeAvail(p, d, left) {
    availCache[availKey(p, d)] = { at: Date.now(), left: left };
    return left;
  }

  /** 오프라인 모드 잔여석 — 이 브라우저의 신청분 + 데모용 사전 점유 */
  function offlineLeft(programId, dateKey) {
    var program = getProgram(programId);
    var mine = loadBookings().reduce(function (acc, b) {
      if (b.programId !== programId || b.date !== dateKey) return acc;
      acc[b.time] = (acc[b.time] || 0) + b.people;
      return acc;
    }, {});

    var left = {};
    for (var i = 0; i < program.slots.length; i++) {
      var t = program.slots[i];
      var demo = hash(programId + dateKey + t) % (program.capacity - 1);   // 데모 데이터
      left[t] = Math.max(0, program.capacity - demo - (mine[t] || 0));
    }
    return left;
  }

  function fetchAvail(programId, dateKey) {
    var hit = cachedAvail(programId, dateKey);
    if (hit && isFresh(programId, dateKey)) return Promise.resolve(hit);

    if (!REMOTE) return Promise.resolve(storeAvail(programId, dateKey, offlineLeft(programId, dateKey)));

    return apiGet({ action: 'availability', program: programId, date: dateKey })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || 'BAD_RESPONSE');
        return storeAvail(programId, dateKey, res.left || {});
      });
  }

  /* ---- 이 브라우저의 예약 기록 (내 예약 내역용) ------------ */

  function loadBookings() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function writeBookings(list) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) { /* 시크릿 모드 등 */ }
  }

  function saveLocal(booking) {
    var list = loadBookings();
    list.push(booking);
    writeBookings(list);
  }

  function removeLocal(id) {
    writeBookings(loadBookings().filter(function (b) { return b.id !== id; }));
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

  var slotToken = 0;      // 느린 응답이 뒤늦게 화면을 덮어쓰는 것을 막는 토큰
  var submitting = false;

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
      var label = i === 0 ? '오늘'
        : i === 1 && picks[1].getTime() === addDays(start, 1).getTime() ? '내일'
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

  function slotMessage(html) { return '<p class="slot-empty">' + html + '</p>'; }

  function renderSlots() {
    var grid = document.getElementById('slotGrid');
    if (!grid) return;

    if (!state.programId || !state.date) {
      grid.innerHTML = slotMessage('프로그램과 날짜를 먼저 선택해 주세요.');
      return;
    }
    if (validateDate(state.date)) {
      grid.innerHTML = slotMessage('예약할 수 있는 날짜를 먼저 선택해 주세요.');
      return;
    }

    var program = getProgram(state.programId);
    if (!inSeason(program, state.date)) {
      grid.innerHTML = slotMessage('‘' + program.name + '’은(는) ' + program.season +
        ' 운영합니다. 다른 날짜나 프로그램을 선택해 주세요.');
      return;
    }

    var p = state.programId, d = state.date;
    var known = cachedAvail(p, d);

    // 알고 있는 값이 있으면 먼저 그리고, 오래됐으면 뒤에서 새로 받아옵니다
    if (known) paintSlots(program, known);
    else grid.innerHTML = slotMessage('남은 자리를 확인하는 중입니다…');

    if (known && isFresh(p, d)) return;

    var token = ++slotToken;
    fetchAvail(p, d).then(function (left) {
      if (token !== slotToken || state.programId !== p || state.date !== d) return;
      paintSlots(program, left);
      renderPeople();
      updatePeopleHelp();
    }, function () {
      if (token !== slotToken || state.programId !== p || state.date !== d) return;
      if (known) return;   // 예전 값이라도 보여주고 있으면 그대로 둡니다
      grid.innerHTML = slotMessage(
        '남은 자리를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' +
        (SHOP_PHONE ? '<br>급하시면 ' + SHOP_PHONE + ' 로 전화 주세요.' : '') +
        '<br><br><button type="button" class="btn btn-sm" id="slotRetry">다시 시도</button>');
      var retry = document.getElementById('slotRetry');
      if (retry) retry.addEventListener('click', function () {
        invalidateAvail(p, d);
        renderSlots();
      });
    });
  }

  function paintSlots(program, left) {
    var grid = document.getElementById('slotGrid');
    if (!grid) return;

    var isToday = state.date === toKey(today());
    var now = new Date();

    grid.innerHTML = program.slots.map(function (t) {
      var seats = typeof left[t] === 'number' ? left[t] : program.capacity;
      var passed = isToday &&
        (Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) <= now.getHours() * 60 + now.getMinutes() + 60);
      var full = seats < MIN_PEOPLE;
      var note = passed ? '마감' : full ? '예약 마감' : '잔여 ' + seats + '석';

      return '<button type="button" class="slot' +
        (seats <= 3 && !full && !passed ? ' is-low' : '') +
        (state.time === t && !full && !passed ? ' is-selected' : '') + '"' +
        ' data-time="' + t + '"' + (passed || full ? ' disabled' : '') + '>' +
        '<b>' + t + '</b><small>' + note + '</small></button>';
    }).join('');

    if (state.time && !grid.querySelector('.slot.is-selected')) state.time = null;

    if (!grid.querySelector('.slot:not(:disabled)')) {
      grid.insertAdjacentHTML('beforeend',
        slotMessage('이 날은 남은 자리가 없습니다. 다른 날짜를 선택해 주세요.'));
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
    var left = cachedAvail(state.programId, state.date);
    if (!left) return null;
    return typeof left[state.time] === 'number' ? left[state.time] : null;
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

  function makeLocalCode(dateKey) {
    var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    var tail = '';
    for (var i = 0; i < 3; i++) tail += chars.charAt(Math.floor(Math.random() * chars.length));
    return 'HJ-' + dateKey.replace(/-/g, '').slice(2) + '-' + tail;
  }

  function setSubmitting(on) {
    submitting = on;
    var btn = document.getElementById('submitBtn');
    if (!btn) return;
    btn.disabled = on;
    btn.textContent = on ? '신청하는 중…' : '예약 신청하기';
  }

  var SERVER_MESSAGE = {
    FULL: '방금 사이에 자리가 찼습니다. 남은 자리를 다시 확인해 주세요.',
    CLOSED_DAY: '화요일은 정기 휴무입니다. 다른 날짜를 선택해 주세요.',
    PAST_DATE: '지난 날짜는 예약할 수 없습니다.',
    TOO_FAR: '예약은 오늘부터 ' + MAX_AHEAD_DAYS + '일 이내까지 가능합니다.',
    BAD_TIME: '선택하신 시간은 운영하지 않는 시간입니다.',
    BAD_PEOPLE: '인원을 다시 확인해 주세요.',
    BAD_PHONE: '연락처를 010-0000-0000 형식으로 입력해 주세요.',
    BAD_NAME: '예약자 이름을 입력해 주세요.',
    UNKNOWN_PROGRAM: '프로그램 정보가 맞지 않습니다. 새로고침 후 다시 시도해 주세요.',
    BUSY: '지금 예약이 몰리고 있습니다. 잠시 후 다시 시도해 주세요.'
  };

  function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;

    ['program', 'date', 'slot', 'people', 'agree'].forEach(clearError);

    var nameEl = document.getElementById('bookName');
    var phoneEl = document.getElementById('bookPhone');
    var memoEl = document.getElementById('bookMemo');
    var agreeEl = document.getElementById('bookAgree');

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

    if (!nameEl.value.trim()) fail('agree', '예약자 이름을 입력해 주세요.', nameEl);
    else if (!/^[0-9]{9,11}$/.test(digits(phoneEl.value))) fail('agree', '연락처를 010-0000-0000 형식으로 입력해 주세요.', phoneEl);
    else if (!agreeEl.checked) fail('agree', '개인정보 수집·이용에 동의해 주세요.', agreeEl);

    if (firstBad) {
      firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof firstBad.focus === 'function') firstBad.focus({ preventScroll: true });
      return;
    }

    var program = getProgram(state.programId);
    var payload = {
      programId: program.id,
      date: state.date,
      time: state.time,
      people: state.people,
      name: nameEl.value.trim(),
      phone: phoneEl.value.trim(),
      memo: memoEl.value.trim()
    };

    /* --- 오프라인 모드 --- */
    if (!REMOTE) {
      finishBooking({
        id: makeLocalCode(state.date),
        programId: program.id,
        programName: program.name,
        date: state.date,
        time: state.time,
        people: state.people,
        total: program.price * state.people,
        name: payload.name,
        phone: payload.phone,
        memo: payload.memo,
        createdAt: new Date().toISOString(),
        status: '확정 대기'
      });
      return;
    }

    /* --- 구글 시트 연동 --- */
    setSubmitting(true);
    apiPost(payload).then(function (res) {
      if (res && res.ok) {
        finishBooking({
          id: res.id,
          programId: program.id,
          programName: program.name,
          date: state.date,
          time: state.time,
          people: state.people,
          total: res.total,
          name: payload.name,
          phone: payload.phone,
          memo: payload.memo,
          createdAt: new Date().toISOString(),
          status: res.status || '확정 대기'
        });
        return;
      }

      var code = (res && res.error) || 'UNKNOWN';
      var msg = SERVER_MESSAGE[code] || '예약을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';

      if (code === 'FULL') {
        invalidateAvail(program.id, state.date);
        setError('slot', msg + (typeof res.left === 'number' ? ' (남은 자리 ' + res.left + '석)' : ''));
        renderSlots();
        document.getElementById('step3').scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        setError('agree', msg);
      }
    }, function () {
      setError('agree',
        '예약 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' +
        (SHOP_PHONE ? ' 급하시면 ' + SHOP_PHONE + ' 로 전화 주세요.' : ''));
    }).then(function () {
      setSubmitting(false);
    });
  }

  function finishBooking(booking) {
    saveLocal(booking);
    invalidateAvail(booking.programId, booking.date);
    showDone(booking);
    resetForm();
    renderMyBookings();
    renderSlots();
  }

  function resetForm() {
    var form = document.getElementById('bookingForm');
    if (form) form.reset();

    state.time = null;
    state.people = MIN_PEOPLE;

    /* form.reset() 은 날짜칸까지 비우지만 선택한 날짜(state.date)는 그대로 두므로,
       시간표만 남고 날짜칸이 빈 것처럼 보이지 않도록 화면을 다시 맞춥니다. */
    var dateInput = document.getElementById('bookDate');
    if (dateInput && state.date) dateInput.value = state.date;
    document.querySelectorAll('.qd').forEach(function (el) {
      el.classList.toggle('is-selected', el.getAttribute('data-date') === state.date);
    });

    document.querySelectorAll('.slot').forEach(function (b) { b.classList.remove('is-selected'); });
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
        '<li class="mb-item" data-id="' + b.id + '">' +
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
      btn.addEventListener('click', function () { onCancel(btn); });
    });
  }

  function onCancel(btn) {
    var id = btn.getAttribute('data-id');
    var booking = loadBookings().filter(function (b) { return b.id === id; })[0];
    if (!booking) return;

    var past = parseKey(booking.date) < today();
    var question = past
      ? '내역 ' + id + ' 을(를) 목록에서 지우시겠습니까?'
      : '예약 ' + id + ' 을(를) 취소하시겠습니까?\n이용 3일 전까지는 전액 환불됩니다.';
    if (!window.confirm(question)) return;

    // 지난 예약은 화면 정리이므로 서버를 건드리지 않습니다
    if (!REMOTE || past) {
      removeLocal(id);
      invalidateAvail(booking.programId, booking.date);
      renderMyBookings();
      renderSlots();
      return;
    }

    btn.disabled = true;
    btn.textContent = '취소 중…';

    apiPost({ action: 'cancel', id: id, phoneLast4: digits(booking.phone).slice(-4) })
      .then(function (res) {
        if (res && (res.ok || res.error === 'NOT_FOUND')) {
          removeLocal(id);
          invalidateAvail(booking.programId, booking.date);
          renderMyBookings();
          renderSlots();
          return;
        }
        btn.disabled = false;
        btn.textContent = '취소';
        window.alert(res && res.error === 'PHONE_MISMATCH'
          ? '연락처가 맞지 않아 취소하지 못했습니다. 가게로 전화 주세요.'
          : '취소하지 못했습니다. 잠시 후 다시 시도하시거나 가게로 전화 주세요.'
            + (SHOP_PHONE ? '\n' + SHOP_PHONE : ''));
      }, function () {
        btn.disabled = false;
        btn.textContent = '취소';
        window.alert('예약 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'
          + (SHOP_PHONE ? '\n' + SHOP_PHONE : ''));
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
        var v = digits(phone.value).slice(0, 11);
        if (v.length > 7) v = v.slice(0, 3) + '-' + v.slice(3, 7) + '-' + v.slice(7);
        else if (v.length > 3) v = v.slice(0, 3) + '-' + v.slice(3);
        phone.value = v;
      });
    }

    // 오프라인 모드일 때 폼 아래에 상태를 표시합니다
    var foot = document.querySelector('.form-foot');
    if (foot && !REMOTE) {
      foot.innerHTML = '신청 후 조합 담당자가 영업시간 내에 연락드려 최종 확정합니다.' +
        '<br><b>※ 지금은 데모 모드입니다 — 신청 내역이 이 브라우저에만 저장되고 가게로 전달되지 않습니다.</b>';
    }

    console.info(REMOTE
      ? '[한수풀작지왓] 예약 연동: 구글 시트'
      : '[한수풀작지왓] 예약 연동이 설정되지 않아 오프라인(데모) 모드로 동작합니다. assets/js/config.js 참고');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
