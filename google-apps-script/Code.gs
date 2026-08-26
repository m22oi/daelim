/**
 * ============================================================
 *  한수풀작지왓 — 체험 예약 백엔드 (Google Apps Script)
 * ------------------------------------------------------------
 *  이 파일을 예약용 구글 시트에 붙여넣고 "웹 앱"으로 배포하면,
 *  랜딩페이지의 예약 폼이 이 시트에 직접 기록됩니다.
 *
 *  설치 방법은 google-apps-script/설치방법.md 를 보세요.
 * ============================================================
 */

/* ------------------------------------------------------------
   설정 — 여기만 바꾸면 됩니다
   ------------------------------------------------------------ */

/** 예약이 쌓일 시트(탭) 이름. 없으면 자동으로 만듭니다. */
var SHEET_NAME = '예약';

/** 새 예약이 들어올 때 알림 메일을 받을 주소. 비워두면 메일을 보내지 않습니다. */
var NOTIFY_EMAIL = '';

/** 정기 휴무 요일 (0=일, 1=월, 2=화 …) */
var CLOSED_WEEKDAY = 2;

/** 오늘부터 며칠 뒤까지 예약을 받을지 */
var MAX_AHEAD_DAYS = 60;

var MIN_PEOPLE = 2;
var MAX_PEOPLE = 10;
var TZ = 'Asia/Seoul';

/**
 * 체험 프로그램 표.
 * ★ 랜딩페이지 assets/js/booking.js 의 PROGRAMS 와 반드시 같아야 합니다.
 *   (가격·정원·시간은 클라이언트를 믿지 않고 여기 값으로 다시 계산합니다)
 */
var PROGRAMS = {
  'pumpkin-jireum': {
    name: '작지왓 단호박 지름떡',
    price: 25000, capacity: 12, slots: ['10:30', '14:00', '16:30']
  },
  'pumpkin-sangae': {
    name: '단호박 상애떡 (술빵)',
    price: 30000, capacity: 10, slots: ['10:30', '14:00']
  },
  'buckwheat-levain': {
    name: '구덕 메밀 르뱅쿠키',
    price: 28000, capacity: 14, slots: ['11:00', '14:30', '16:00']
  },
  'pumpkin-injeolmi': {
    name: '몽생이 단호박 인절미',
    price: 22000, capacity: 14, slots: ['11:00', '14:30', '16:30']
  }
};

/* 시트 열 구성 — 순서를 바꾸면 아래 COL 상수도 함께 바꿔야 합니다 */
var HEADERS = [
  '예약번호', '신청일시', '상태', '프로그램', '날짜', '시간',
  '인원', '금액', '이름', '연락처', '요청사항', '프로그램ID'
];
var COL = {
  ID: 1, CREATED: 2, STATUS: 3, PROGRAM: 4, DATE: 5, TIME: 6,
  PEOPLE: 7, TOTAL: 8, NAME: 9, PHONE: 10, MEMO: 11, PROGRAM_ID: 12
};

var STATUS_PENDING  = '확정 대기';
var STATUS_CANCELED = '취소';

/* ------------------------------------------------------------
   최초 1회 실행 — 시트와 머리글을 만듭니다
   ------------------------------------------------------------ */

function setup() {
  var sheet = ensureSheet();
  SpreadsheetApp.getActive().toast('준비 완료: "' + SHEET_NAME + '" 시트를 사용합니다.', '한수풀작지왓', 5);
  return sheet.getName();
}

function ensureSheet() {
  var ss = SpreadsheetApp.getActive();
  var sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  // 머리글이 비어 있으면 채우고 서식을 잡습니다
  if (String(sheet.getRange(1, 1).getValue()).trim() === '') {
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setValues([HEADERS])
      .setFontWeight('bold')
      .setBackground('#576a4c')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    var widths = [130, 150, 90, 190, 110, 80, 60, 90, 100, 130, 260, 150];
    for (var i = 0; i < widths.length; i++) sheet.setColumnWidth(i + 1, widths[i]);
    sheet.getRange(2, COL.DATE, sheet.getMaxRows() - 1, 1).setNumberFormat('@');   // 날짜를 문자열로 고정
    sheet.getRange(2, COL.PHONE, sheet.getMaxRows() - 1, 1).setNumberFormat('@');  // 연락처 앞 0 보존
    sheet.getRange(2, COL.TOTAL, sheet.getMaxRows() - 1, 1).setNumberFormat('#,##0"원"');
  }
  return sheet;
}

/* ------------------------------------------------------------
   HTTP 진입점
   ------------------------------------------------------------ */

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'ping';

  if (action === 'ping') {
    return json({
      ok: true,
      service: 'hansupul-booking',
      version: 1,
      programs: Object.keys(PROGRAMS),
      sheet: SHEET_NAME,
      today: todayKey()
    });
  }

  if (action === 'availability') {
    return json(availability(e.parameter.program, e.parameter.date));
  }

  return json({ ok: false, error: 'UNKNOWN_ACTION' });
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: 'BAD_JSON' });
  }

  if (body.action === 'cancel') return json(cancelBooking(body));
  return json(createBooking(body));
}

/* ------------------------------------------------------------
   잔여석 조회
   ------------------------------------------------------------ */

function availability(programId, dateKey) {
  var program = PROGRAMS[programId];
  if (!program) return { ok: false, error: 'UNKNOWN_PROGRAM' };
  if (!isValidDateKey(dateKey)) return { ok: false, error: 'BAD_DATE' };

  var booked = {};
  var left = {};
  for (var i = 0; i < program.slots.length; i++) booked[program.slots[i]] = 0;

  var rows = readRows();
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (row[COL.PROGRAM_ID - 1] !== programId) continue;
    if (asDateKey(row[COL.DATE - 1]) !== dateKey) continue;
    if (row[COL.STATUS - 1] === STATUS_CANCELED) continue;

    var t = asTime(row[COL.TIME - 1]);
    if (booked[t] === undefined) continue;
    booked[t] += Number(row[COL.PEOPLE - 1]) || 0;
  }

  for (var s = 0; s < program.slots.length; s++) {
    var slot = program.slots[s];
    left[slot] = Math.max(0, program.capacity - booked[slot]);
  }

  return {
    ok: true,
    program: programId,
    date: dateKey,
    capacity: program.capacity,
    slots: program.slots,
    booked: booked,
    left: left
  };
}

/* ------------------------------------------------------------
   예약 생성
   ------------------------------------------------------------ */

function createBooking(b) {
  var program = PROGRAMS[b && b.programId];
  if (!program) return { ok: false, error: 'UNKNOWN_PROGRAM' };

  var dateKey = String(b.date || '');
  var dateErr = checkDate(dateKey);
  if (dateErr) return { ok: false, error: dateErr };

  var time = String(b.time || '');
  if (program.slots.indexOf(time) === -1) return { ok: false, error: 'BAD_TIME' };

  var people = Math.floor(Number(b.people));
  if (!(people >= MIN_PEOPLE && people <= MAX_PEOPLE)) return { ok: false, error: 'BAD_PEOPLE' };

  var name = String(b.name || '').trim();
  if (!name) return { ok: false, error: 'BAD_NAME' };

  var phone = String(b.phone || '').replace(/[^0-9]/g, '');
  if (!/^[0-9]{9,11}$/.test(phone)) return { ok: false, error: 'BAD_PHONE' };

  var memo = String(b.memo || '').trim().slice(0, 500);

  // 동시에 두 명이 마지막 자리를 잡는 것을 막습니다
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return { ok: false, error: 'BUSY' };
  }

  try {
    var avail = availability(b.programId, dateKey);
    if (!avail.ok) return { ok: false, error: avail.error || 'BAD_REQUEST' };

    var left = avail.left[time];
    if (typeof left !== 'number') return { ok: false, error: 'BAD_TIME' };
    if (people > left) return { ok: false, error: 'FULL', left: left };

    var sheet = ensureSheet();
    var id = makeId(dateKey);
    var total = program.price * people;
    var now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');

    var row = [];
    row[COL.ID - 1] = id;
    row[COL.CREATED - 1] = now;
    row[COL.STATUS - 1] = STATUS_PENDING;
    row[COL.PROGRAM - 1] = program.name;
    row[COL.DATE - 1] = dateKey;
    row[COL.TIME - 1] = time;
    row[COL.PEOPLE - 1] = people;
    row[COL.TOTAL - 1] = total;
    row[COL.NAME - 1] = name;
    row[COL.PHONE - 1] = formatPhone(phone);
    row[COL.MEMO - 1] = memo;
    row[COL.PROGRAM_ID - 1] = b.programId;

    sheet.appendRow(row);
    SpreadsheetApp.flush();

    notify(id, program.name, dateKey, time, people, total, name, phone, memo);

    return {
      ok: true,
      id: id,
      total: total,
      status: STATUS_PENDING,
      left: left - people
    };
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------
   예약 취소 — 예약번호 + 연락처 뒤 4자리로 본인 확인
   ------------------------------------------------------------ */

function cancelBooking(b) {
  var id = String((b && b.id) || '').trim().toUpperCase();
  var last4 = String((b && b.phoneLast4) || '').replace(/[^0-9]/g, '');
  if (!id) return { ok: false, error: 'BAD_ID' };

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return { ok: false, error: 'BUSY' };
  }

  try {
    var sheet = ensureSheet();
    var rows = readRows();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL.ID - 1]).trim().toUpperCase() !== id) continue;

      var stored = String(rows[i][COL.PHONE - 1]).replace(/[^0-9]/g, '');
      if (last4 && stored.slice(-4) !== last4) return { ok: false, error: 'PHONE_MISMATCH' };

      if (String(rows[i][COL.STATUS - 1]) === STATUS_CANCELED) {
        return { ok: true, id: id, alreadyCanceled: true };
      }

      sheet.getRange(i + 2, COL.STATUS).setValue(STATUS_CANCELED);
      SpreadsheetApp.flush();
      return { ok: true, id: id };
    }
    return { ok: false, error: 'NOT_FOUND' };
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------
   보조 함수
   ------------------------------------------------------------ */

function readRows() {
  var sheet = ensureSheet();
  var last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
}

function makeId(dateKey) {
  var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // 헷갈리는 I,L,O,0,1 제외
  var used = {};
  var rows = readRows();
  for (var i = 0; i < rows.length; i++) used[String(rows[i][COL.ID - 1])] = true;

  var base = 'HJ-' + dateKey.replace(/-/g, '').slice(2) + '-';
  for (var attempt = 0; attempt < 50; attempt++) {
    var tail = '';
    for (var k = 0; k < 3; k++) tail += chars.charAt(Math.floor(Math.random() * chars.length));
    if (!used[base + tail]) return base + tail;
  }
  return base + String(rows.length + 1);
}

function formatPhone(digits) {
  if (digits.length === 11) return digits.slice(0, 3) + '-' + digits.slice(3, 7) + '-' + digits.slice(7);
  if (digits.length === 10) return digits.slice(0, 3) + '-' + digits.slice(3, 6) + '-' + digits.slice(6);
  return digits;
}

function todayKey() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

function isValidDateKey(k) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(k || ''));
}

/** 시트 셀이 Date 로 저장돼 있어도 'YYYY-MM-DD' 문자열로 되돌립니다 */
function asDateKey(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v).trim();
}

/** 시트 셀이 시간 값으로 저장돼 있어도 'HH:mm' 문자열로 되돌립니다 */
function asTime(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'HH:mm');
  return String(v).trim();
}

function checkDate(dateKey) {
  if (!isValidDateKey(dateKey)) return 'BAD_DATE';

  var parts = dateKey.split('-');
  var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(d.getTime())) return 'BAD_DATE';
  if (d.getDay() === CLOSED_WEEKDAY) return 'CLOSED_DAY';

  var t = todayKey().split('-');
  var today = new Date(Number(t[0]), Number(t[1]) - 1, Number(t[2]));
  if (d < today) return 'PAST_DATE';

  var limit = new Date(today.getTime());
  limit.setDate(limit.getDate() + MAX_AHEAD_DAYS);
  if (d > limit) return 'TOO_FAR';

  return null;
}

function notify(id, programName, dateKey, time, people, total, name, phone, memo) {
  if (!NOTIFY_EMAIL) return;
  try {
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      subject: '[한수풀작지왓] 새 체험 예약 — ' + programName + ' ' + dateKey + ' ' + time,
      body: [
        '예약번호: ' + id,
        '프로그램: ' + programName,
        '일시: ' + dateKey + ' ' + time,
        '인원: ' + people + '명',
        '금액: ' + total.toLocaleString() + '원',
        '예약자: ' + name + ' (' + formatPhone(phone) + ')',
        '요청사항: ' + (memo || '-'),
        '',
        '시트에서 확인: ' + SpreadsheetApp.getActive().getUrl()
      ].join('\n')
    });
  } catch (err) {
    // 메일 실패가 예약 저장을 막지 않도록 무시합니다
    console.error('알림 메일 실패: ' + err);
  }
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------
   스크립트 편집기에서 직접 눌러 확인할 수 있는 테스트
   ------------------------------------------------------------ */

function 테스트_잔여석() {
  var r = availability('pumpkin-jireum', todayKey());
  console.log(JSON.stringify(r, null, 2));
}

function 테스트_예약생성() {
  var r = createBooking({
    programId: 'pumpkin-jireum',
    date: todayKey(),
    time: '14:00',
    people: 2,
    name: '테스트',
    phone: '01000000000',
    memo: '스크립트 편집기에서 만든 테스트 예약입니다. 확인 후 지우세요.'
  });
  console.log(JSON.stringify(r, null, 2));
}
