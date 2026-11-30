import { TEACHER_LIST } from '../data/teacherMap';

const INITIAL_TEACHER_ROWS_JS = TEACHER_LIST.map(
  (t) =>
    `  [${JSON.stringify(t.code)}, ${JSON.stringify(t.name)}, ${JSON.stringify(t.department)}, ${JSON.stringify(t.wiredIp)}, ${JSON.stringify(t.wirelessIp)}]`
).join(',\n');

export const GAS_SCRIPT_TEMPLATE = `/**
 * 상일미디어고등학교 교원 PC 고장신고 및 관제 시스템 (PC119)
 * Google Apps Script 웹앱 백엔드 (Code.gs)
 *
 * [포함 시트]
 * 1. PC119_신고내역 : 고장 신고 접수 및 처리 상태 관리
 * 2. 교원명단       : 코드 | 성명 | 교무실 | 유선IP | 무선IP (실시간 연동)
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

const SHEET_NAME = 'PC119_신고내역';
const HEADERS = [
  'id',
  'teacherCode',
  'teacherName',
  'department',
  'wiredIp',
  'wirelessIp',
  'networkType',
  'category',
  'urgency',
  'description',
  'visitNote',
  'status',
  'adminNote',
  'createdAt',
  'updatedAt',
  'resolvedAt',
];

const TEACHER_SHEET_NAME = '교원명단';
const TEACHER_HEADERS = ['코드', '성명', '교무실', '유선IP', '무선IP'];

const INITIAL_TEACHERS = [
${INITIAL_TEACHER_ROWS_JS}
];

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * '교원명단' 시트 자동 생성 및 초기 92명 데이터 일괄 채우기
 * (Apps Script 에디터에서 직접 실행하거나 ?type=teachers 첫 호출 시 자동 실행됨)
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
    const wiredIp = String(rows[i][3] || '').trim();
    const wirelessIp = String(rows[i][4] || '').trim();

    if (!code && !name) {
      continue;
    }

    teachers.push({
      code: code,
      name: name,
      department: department || '미지정',
      wiredIp: wiredIp || '미등록',
      wirelessIp: wirelessIp || '미등록',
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
    const type = e && e.parameter && e.parameter.type ? String(e.parameter.type) : '';

    if (type === 'teachers') {
      const teachers = getTeachersList();
      return jsonOutput({ success: true, teachers: teachers });
    }

    const sheet = getOrCreateSheet();
    const values = sheet.getDataRange().getValues();
    if (values.length <= 1) {
      return jsonOutput({ ok: true, tickets: [] });
    }
    const headers = values[0];
    const tickets = values.slice(1).map(function (row) {
      const obj = {};
      headers.forEach(function (key, idx) {
        obj[key] = row[idx] !== undefined && row[idx] !== null ? String(row[idx]) : '';
      });
      return obj;
    });
    tickets.sort(function (a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
    return jsonOutput({ ok: true, tickets: tickets });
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
    const sheet = getOrCreateSheet();

    if (action === 'create') {
      const t = body.ticket;
      const row = HEADERS.map(function (key) {
        return t[key] !== undefined && t[key] !== null ? t[key] : '';
      });
      sheet.appendRow(row);
      return jsonOutput({ ok: true, ticket: t });
    }

    const values = sheet.getDataRange().getValues();
    const headers = values[0];
    const idCol = headers.indexOf('id');

    if (action === 'update') {
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][idCol]) === String(body.id)) {
          const statusCol = headers.indexOf('status') + 1;
          const noteCol = headers.indexOf('adminNote') + 1;
          const updatedCol = headers.indexOf('updatedAt') + 1;
          const resolvedCol = headers.indexOf('resolvedAt') + 1;

          sheet.getRange(i + 1, statusCol).setValue(body.status);
          sheet.getRange(i + 1, noteCol).setValue(body.adminNote || '');
          sheet.getRange(i + 1, updatedCol).setValue(body.updatedAt);
          sheet.getRange(i + 1, resolvedCol).setValue(body.resolvedAt || '');
          return jsonOutput({ ok: true });
        }
      }
      return jsonOutput({ ok: false, error: 'Ticket not found' });
    }

    if (action === 'delete') {
      for (let i = 1; i < values.length; i++) {
        if (String(values[i][idCol]) === String(body.id)) {
          sheet.deleteRow(i + 1);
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
