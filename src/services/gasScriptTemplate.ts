import { TEACHER_LIST } from '../data/teacherMap';

const INITIAL_TEACHER_ROWS_JS = TEACHER_LIST.map(
  (t) =>
    `  [${JSON.stringify(t.code)}, ${JSON.stringify(t.name)}, ${JSON.stringify(t.department)}]`
).join(',\n');

export const GAS_SCRIPT_TEMPLATE = `/**
 * 상일미디어고등학교 교원 PC 고장신고 및 관제 시스템 (PC119)
 * Google Apps Script 웹앱 백엔드 (Code.gs)
 *
 * [포함 시트]
 * 1. 신고내역 : 접수ID | 접수일시 | 교원명 | 교무실 | 증상 | 상태 | 방문안내메모 (7열)
 * 2. 교원명단 : 코드 | 성명 | 교무실 (3열 · 실시간 연동)
 * 3. 설정     : 키 | 값 (ADMIN_PIN 등 시스템 설정 저장)
 *
 * [배포 방법]
 * 1. Google 스프레드시트 생성 후 [확장 프로그램] -> [Apps Script] 실행
 * 2. 아래 코드를 전체 붙여넣고 저장
 * 3. (선택) 상단 함수 선택에서 initTeacherSheet 실행 시 '교원명단' 시트 92명 즉시 초기화
 * 4. 우측 상단 [배포] -> [새 배포] -> 유형: [웹 앱]
 *    - 다음 사용자 권한으로 실행: 나
 *    - 액세스 권한이 있는 사용자: 모든 사용자
 * 5. 발급된 웹 앱 URL을 PC119 관리자 화면 [GAS API 설정]에 입력
 */

const REPORT_SHEET_NAME = '신고내역';
const REPORT_HEADERS = [
  '접수ID',
  '접수일시',
  '교원명',
  '교무실',
  '증상',
  '상태',
  '방문안내메모',
];

const TEACHER_SHEET_NAME = '교원명단';
const TEACHER_HEADERS = ['코드', '성명', '교무실'];

const SETTINGS_SHEET_NAME = '설정';
const SETTINGS_HEADERS = ['키', '값'];
const ADMIN_PIN_KEY = 'ADMIN_PIN';
const DEFAULT_ADMIN_PIN = '1190';

const INITIAL_TEACHERS = [
${INITIAL_TEACHER_ROWS_JS}
];

function getOrCreateReportSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(REPORT_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(REPORT_SHEET_NAME);
    sheet.appendRow(REPORT_HEADERS);
    sheet.getRange(1, 1, 1, REPORT_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * '설정' 시트 자동 생성 및 기본 ADMIN_PIN 초기화
 */
function getOrCreateSettingsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SETTINGS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SETTINGS_SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SETTINGS_HEADERS);
    sheet.getRange(1, 1, 1, SETTINGS_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  const lastRow = sheet.getLastRow();
  let hasPinRow = false;
  if (lastRow > 1) {
    const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0] || '').trim() === ADMIN_PIN_KEY) {
        hasPinRow = true;
        break;
      }
    }
  }

  if (!hasPinRow) {
    const nextRow = sheet.getLastRow() + 1;
    sheet.getRange(nextRow, 1).setValue(ADMIN_PIN_KEY);
    sheet.getRange(nextRow, 2).setNumberFormat('@').setValue(DEFAULT_ADMIN_PIN);
  }

  return sheet;
}

function getAdminPinValue() {
  const sheet = getOrCreateSettingsSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return DEFAULT_ADMIN_PIN;
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === ADMIN_PIN_KEY) {
      const pinVal = String(rows[i][1] !== undefined && rows[i][1] !== null ? rows[i][1] : '').trim();
      return pinVal || DEFAULT_ADMIN_PIN;
    }
  }

  return DEFAULT_ADMIN_PIN;
}

function setAdminPinValue(newPin) {
  const cleaned = String(newPin || '').trim();
  if (!cleaned) {
    throw new Error('유효한 PIN 번호를 입력해 주세요.');
  }

  const sheet = getOrCreateSettingsSheet();
  const lastRow = sheet.getLastRow();

  if (lastRow > 1) {
    const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0] || '').trim() === ADMIN_PIN_KEY) {
        sheet.getRange(i + 2, 2).setNumberFormat('@').setValue(cleaned);
        return cleaned;
      }
    }
  }

  const nextRow = sheet.getLastRow() + 1;
  sheet.getRange(nextRow, 1).setValue(ADMIN_PIN_KEY);
  sheet.getRange(nextRow, 2).setNumberFormat('@').setValue(cleaned);
  return cleaned;
}

/**
 * '교원명단' 시트 자동 생성 및 초기 92명 데이터 일괄 채우기
 */
function initTeacherSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(TEACHER_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(TEACHER_SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(TEACHER_HEADERS);
    sheet.getRange(1, 1, 1, TEACHER_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  if (sheet.getLastRow() <= 1 && INITIAL_TEACHERS.length > 0) {
    sheet
      .getRange(2, 1, INITIAL_TEACHERS.length, TEACHER_HEADERS.length)
      .setValues(INITIAL_TEACHERS);
  }

  return sheet;
}

function getTeachersList() {
  const sheet = initTeacherSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, TEACHER_HEADERS.length).getValues();
  const teachers = [];

  for (let i = 0; i < rows.length; i++) {
    const code = String(rows[i][0] || '').trim();
    const name = String(rows[i][1] || '').trim();
    const department = String(rows[i][2] || '').trim();

    if (!code && !name) {
      continue;
    }

    teachers.push({
      code: code,
      name: name,
      department: department || '미지정',
    });
  }

  return teachers;
}

function jsonOutput(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const type = params.type ? String(params.type) : '';
    const action = params.action ? String(params.action) : '';

    if (action === 'verifyPin') {
      const inputPin = String(params.pin || '').trim();
      const storedPin = getAdminPinValue();
      return jsonOutput({ ok: true, valid: inputPin === storedPin });
    }

    if (type === 'teachers') {
      const teachers = getTeachersList();
      return jsonOutput({ success: true, teachers: teachers });
    }

    const adminPin = getAdminPinValue();
    const sheet = getOrCreateReportSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonOutput({ ok: true, tickets: [], adminPin: adminPin });
    }

    const rows = sheet.getRange(2, 1, lastRow - 1, REPORT_HEADERS.length).getValues();
    const tickets = [];

    for (let i = 0; i < rows.length; i++) {
      const id = String(rows[i][0] || '').trim();
      if (!id) continue;
      tickets.push({
        id: id,
        createdAt: rows[i][1] instanceof Date ? rows[i][1].toISOString() : String(rows[i][1] || ''),
        teacherName: String(rows[i][2] || ''),
        department: String(rows[i][3] || ''),
        symptom: String(rows[i][4] || ''),
        status: String(rows[i][5] || '대기'),
        adminNote: String(rows[i][6] || ''),
      });
    }

    tickets.sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });

    return jsonOutput({ ok: true, tickets: tickets, adminPin: adminPin });
  } catch (err) {
    return jsonOutput({ ok: false, success: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse(e.postData.contents);
    const action = body.action;

    if (action === 'updatePin') {
      const updatedPin = setAdminPinValue(body.pin);
      return jsonOutput({ ok: true, adminPin: updatedPin });
    }

    const sheet = getOrCreateReportSheet();

    if (action === 'create') {
      const t = body.ticket;
      sheet.appendRow([
        t.id || '',
        t.createdAt || new Date().toISOString(),
        t.teacherName || '',
        t.department || '',
        t.symptom || '',
        t.statusLabel || '대기',
        t.adminNote || '',
      ]);
      return jsonOutput({ ok: true, ticket: t });
    }

    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonOutput({ ok: false, error: 'Ticket not found' });
    }

    const idValues = sheet.getRange(2, 1, lastRow - 1, 1).getValues();

    if (action === 'update') {
      for (let i = 0; i < idValues.length; i++) {
        if (String(idValues[i][0]).trim() === String(body.id).trim()) {
          const rowIndex = i + 2;
          sheet.getRange(rowIndex, 6).setValue(body.statusLabel || body.status || '대기');
          sheet.getRange(rowIndex, 7).setValue(body.adminNote || '');
          return jsonOutput({ ok: true });
        }
      }
      return jsonOutput({ ok: false, error: 'Ticket not found' });
    }

    if (action === 'delete') {
      for (let i = 0; i < idValues.length; i++) {
        if (String(idValues[i][0]).trim() === String(body.id).trim()) {
          sheet.deleteRow(i + 2);
          return jsonOutput({ ok: true });
        }
      }
      return jsonOutput({ ok: false, error: 'Ticket not found' });
    }

    return jsonOutput({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonOutput({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
`;
