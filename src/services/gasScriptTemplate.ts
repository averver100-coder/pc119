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
 * 4. 증상목록 : id | order | title | subtitle | icon | color | active (7열 · 증상 관리 CRUD)
 * 5. 감사로그 : 일시 | 작업자 | 구분 | 상세내용 (4열 · 시스템 감사 로그)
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
const VACATION_MODE_KEY = 'VACATION_MODE';
const VACATION_TITLE_KEY = 'VACATION_TITLE';
const VACATION_MESSAGE_KEY = 'VACATION_MESSAGE';
const DEFAULT_VACATION_MODE = 'N';
const DEFAULT_VACATION_TITLE = '담당자 부재중(연가) 안내';
const DEFAULT_VACATION_MESSAGE =
  '현재 담당자 휴가로 인해 복귀 후 접수 순서대로 방문 예정입니다. 급한 용무 외 개인 연락은 자제 부탁드리며, 요청을 남겨주시면 복귀 즉시 처리해 드리겠습니다.';

const SYMPTOM_SHEET_NAME = '증상목록';
const SYMPTOM_HEADERS = ['id', 'order', 'title', 'subtitle', 'icon', 'color', 'active'];

const AUDIT_SHEET_NAME = '감사로그';
const AUDIT_HEADERS = ['일시', '작업자', '구분', '상세내용'];

const INITIAL_SYMPTOMS = [
  ['sym_shield', 1, '내PC지키미 비번 초기화', '개인정보보안 비밀번호 초기화', 'Shield', 'indigo', 'Y'],
  ['sym_1', 2, '인터넷·네트워크 안 됨', '인터넷 끊김 · 접속 불가', 'WifiOff', 'blue', 'Y'],
  ['sym_2', 3, 'PC 전원·부팅 불량', '켜지지 않음 · 블루스크린', 'Power', 'red', 'Y'],
  ['sym_3', 4, '프린터·인쇄 오류', '인쇄 대기 · 용지 · 스캔', 'Printer', 'purple', 'Y'],
  ['sym_4', 5, '모니터·화면 출력 이상', '화면 안 나옴 · 프로젝터', 'Monitor', 'cyan', 'Y'],
  ['sym_5', 6, '한글·오피스·나이스 오류', '프로그램 실행 · 인증서', 'FileWarning', 'amber', 'Y'],
  ['sym_6', 7, '속도 저하·멈춤', '버벅임 · 팝업 · 프리징', 'Cpu', 'yellow', 'Y'],
  ['sym_7', 8, '소리·마이크·화상 이상', '스피커 · 마이크 · 웹캠', 'Volume2', 'pink', 'Y'],
  ['sym_8', 9, '기타 장비·주변기기', '키보드 · 마우스 · 전자칠판', 'Keyboard', 'emerald', 'Y'],
];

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

  const existingKeys = {};
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      const k = String(keys[i][0] || '').trim();
      if (k) {
        existingKeys[k] = true;
      }
    }
  }

  const defaultEntries = [
    [ADMIN_PIN_KEY, DEFAULT_ADMIN_PIN],
    [VACATION_MODE_KEY, DEFAULT_VACATION_MODE],
    [VACATION_TITLE_KEY, DEFAULT_VACATION_TITLE],
    [VACATION_MESSAGE_KEY, DEFAULT_VACATION_MESSAGE],
  ];

  for (let i = 0; i < defaultEntries.length; i++) {
    const entryKey = defaultEntries[i][0];
    const entryVal = defaultEntries[i][1];
    if (!existingKeys[entryKey]) {
      const nextRow = sheet.getLastRow() + 1;
      sheet.getRange(nextRow, 1).setValue(entryKey);
      sheet.getRange(nextRow, 2).setNumberFormat('@').setValue(entryVal);
    }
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

function getVacationSettings() {
  const sheet = getOrCreateSettingsSheet();
  const lastRow = sheet.getLastRow();
  const map = {};

  if (lastRow > 1) {
    const rows = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    for (let i = 0; i < rows.length; i++) {
      const key = String(rows[i][0] || '').trim();
      if (key) {
        map[key] =
          rows[i][1] !== undefined && rows[i][1] !== null
            ? String(rows[i][1]).trim()
            : '';
      }
    }
  }

  const vacationMode = String(map[VACATION_MODE_KEY] || DEFAULT_VACATION_MODE)
    .trim()
    .toUpperCase();
  const vacationTitle =
    String(map[VACATION_TITLE_KEY] || '').trim() || DEFAULT_VACATION_TITLE;
  const vacationMessage =
    String(map[VACATION_MESSAGE_KEY] || '').trim() || DEFAULT_VACATION_MESSAGE;

  return {
    active: vacationMode === 'Y',
    title: vacationTitle,
    message: vacationMessage,
  };
}

function upsertSettingValue(sheet, key, value) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0] || '').trim() === key) {
        sheet.getRange(i + 2, 2).setNumberFormat('@').setValue(value);
        return;
      }
    }
  }
  const nextRow = sheet.getLastRow() + 1;
  sheet.getRange(nextRow, 1).setValue(key);
  sheet.getRange(nextRow, 2).setNumberFormat('@').setValue(value);
}

function saveVacationSettings(payload) {
  const sheet = getOrCreateSettingsSheet();
  const item =
    payload && payload.vacation && typeof payload.vacation === 'object'
      ? payload.vacation
      : payload || {};

  const rawActive = item.active;
  const modeValue =
    rawActive === true || String(rawActive || '').trim().toUpperCase() === 'Y'
      ? 'Y'
      : 'N';
  const titleValue =
    String(item.title !== undefined && item.title !== null ? item.title : '').trim() ||
    DEFAULT_VACATION_TITLE;
  const messageValue =
    String(
      item.message !== undefined && item.message !== null ? item.message : ''
    ).trim() || DEFAULT_VACATION_MESSAGE;

  upsertSettingValue(sheet, VACATION_MODE_KEY, modeValue);
  upsertSettingValue(sheet, VACATION_TITLE_KEY, titleValue);
  upsertSettingValue(sheet, VACATION_MESSAGE_KEY, messageValue);

  return {
    active: modeValue === 'Y',
    title: titleValue,
    message: messageValue,
  };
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

/**
 * '증상목록' 시트 자동 생성 및 기본 8개 증상 초기화
 */
function ensureSymptomSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SYMPTOM_SHEET_NAME);
  const isNew = !sheet;
  if (!sheet) {
    sheet = ss.insertSheet(SYMPTOM_SHEET_NAME);
  }

  if (isNew || sheet.getLastRow() === 0) {
    sheet.clear();
    sheet.appendRow(SYMPTOM_HEADERS);
    sheet.getRange(1, 1, 1, SYMPTOM_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    if (INITIAL_SYMPTOMS.length > 0) {
      sheet
        .getRange(2, 1, INITIAL_SYMPTOMS.length, SYMPTOM_HEADERS.length)
        .setValues(INITIAL_SYMPTOMS);
    }
  }

  return sheet;
}

function getSymptomsList() {
  const sheet = ensureSymptomSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, SYMPTOM_HEADERS.length).getValues();
  const symptoms = [];

  for (let i = 0; i < rows.length; i++) {
    const id = String(rows[i][0] || '').trim();
    const title = String(rows[i][2] || '').trim();
    if (!id && !title) {
      continue;
    }

    const orderNum = Number(rows[i][1]);
    const activeRaw = String(rows[i][6] || 'Y').trim().toUpperCase();

    symptoms.push({
      id: id || 'sym_' + (i + 1),
      order: isNaN(orderNum) || orderNum <= 0 ? i + 1 : orderNum,
      title: title,
      subtitle: String(rows[i][3] || '').trim(),
      icon: String(rows[i][4] || 'Wrench').trim(),
      color: String(rows[i][5] || 'blue').trim(),
      active: activeRaw === 'N' ? 'N' : 'Y',
    });
  }

  symptoms.sort(function (a, b) {
    if (a.order !== b.order) {
      return a.order - b.order;
    }
    return String(a.id).localeCompare(String(b.id));
  });

  return symptoms;
}

function saveSymptomItem(payload) {
  const sheet = ensureSymptomSheet();
  const allSymptoms = payload && Array.isArray(payload.allSymptoms) ? payload.allSymptoms : null;

  if (allSymptoms && allSymptoms.length > 0) {
    sheet.clearContents();
    sheet.appendRow(SYMPTOM_HEADERS);
    sheet.getRange(1, 1, 1, SYMPTOM_HEADERS.length).setFontWeight('bold');
    allSymptoms.sort(function(a, b) {
      var oa = Number(a.order) || 999;
      var ob = Number(b.order) || 999;
      if (oa !== ob) return oa - ob;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });
    for (var i = 0; i < allSymptoms.length; i++) {
      var s = allSymptoms[i];
      var sId = String(s.id || ('sym_' + (i + 1)));
      var sOrder = i + 1;
      var sTitle = String(s.title || '').trim();
      var sSub = String(s.subtitle || '').trim();
      var sIcon = String(s.icon || 'Wrench').trim();
      var sColor = String(s.color || 'blue').trim();
      var sActive = String(s.active || 'Y').trim().toUpperCase() === 'N' ? 'N' : 'Y';
      if (sTitle) {
        sheet.appendRow([sId, sOrder, sTitle, sSub, sIcon, sColor, sActive]);
      }
    }
    return getSymptomsList();
  }

  const item = payload && payload.symptom && typeof payload.symptom === 'object' ? payload.symptom : payload;
  const title = String((item && item.title) || '').trim();
  if (!title) {
    throw new Error('증상 제목(title)을 입력해 주세요.');
  }

  const lastRow = sheet.getLastRow();
  const inputId = String((item && item.id) || '').trim();
  const id = inputId || 'sym_' + new Date().getTime();
  const parsedOrder = Number(item && item.order);
  const order = isNaN(parsedOrder) || parsedOrder <= 0 ? Math.max(1, lastRow) : parsedOrder;
  const subtitle = String((item && item.subtitle) || '').trim();
  const icon = String((item && item.icon) || 'Wrench').trim();
  const color = String((item && item.color) || 'blue').trim();
  const active = String((item && item.active) || 'Y').trim().toUpperCase() === 'N' ? 'N' : 'Y';

  if (lastRow > 1 && inputId) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0] || '').trim() === inputId) {
        const rowIndex = i + 2;
        sheet
          .getRange(rowIndex, 2, 1, SYMPTOM_HEADERS.length - 1)
          .setValues([[order, title, subtitle, icon, color, active]]);
        return getSymptomsList();
      }
    }
  }

  sheet.appendRow([id, order, title, subtitle, icon, color, active]);
  return getSymptomsList();
}

function deleteSymptomItem(targetId, allSymptoms) {
  const sheet = ensureSymptomSheet();
  if (allSymptoms && Array.isArray(allSymptoms)) {
    sheet.clearContents();
    sheet.appendRow(SYMPTOM_HEADERS);
    sheet.getRange(1, 1, 1, SYMPTOM_HEADERS.length).setFontWeight('bold');
    allSymptoms.sort(function(a, b) {
      var oa = Number(a.order) || 999;
      var ob = Number(b.order) || 999;
      if (oa !== ob) return oa - ob;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });
    for (var i = 0; i < allSymptoms.length; i++) {
      var s = allSymptoms[i];
      var sId = String(s.id || ('sym_' + (i + 1)));
      var sOrder = i + 1;
      var sTitle = String(s.title || '').trim();
      var sSub = String(s.subtitle || '').trim();
      var sIcon = String(s.icon || 'Wrench').trim();
      var sColor = String(s.color || 'blue').trim();
      var sActive = String(s.active || 'Y').trim().toUpperCase() === 'N' ? 'N' : 'Y';
      if (sTitle) {
        sheet.appendRow([sId, sOrder, sTitle, sSub, sIcon, sColor, sActive]);
      }
    }
    return getSymptomsList();
  }

  const cleanedId = String(targetId || '').trim();
  if (!cleanedId) {
    throw new Error('삭제할 증상 ID가 필요합니다.');
  }

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return false;
  }

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || '').trim() === cleanedId) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }

  return false;
}

function ensureAuditLogSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(AUDIT_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(AUDIT_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(AUDIT_HEADERS);
    sheet.getRange(1, 1, 1, AUDIT_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function appendAuditLogEntry(payload) {
  const sheet = ensureAuditLogSheet();
  const item =
    payload && payload.log && typeof payload.log === 'object'
      ? payload.log
      : payload || {};

  const timestamp = String(item.timestamp || '').trim() || new Date().toISOString();
  const actor = String(item.actor || '시스템').trim() || '시스템';
  const event = String(item.event || '').trim() || '기타';
  const detail = String(item.detail || '').trim();

  sheet.appendRow([timestamp, actor, event, detail]);

  return {
    timestamp: timestamp,
    actor: actor,
    event: event,
    detail: detail,
  };
}

function getAuditLogsList() {
  const sheet = ensureAuditLogSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, AUDIT_HEADERS.length).getValues();
  const logs = [];

  for (let i = 0; i < rows.length; i++) {
    const rawTs = rows[i][0];
    const timestamp =
      rawTs instanceof Date ? rawTs.toISOString() : String(rawTs || '').trim();
    const actor = String(rows[i][1] || '').trim();
    const event = String(rows[i][2] || '').trim();
    const detail = String(rows[i][3] || '').trim();

    if (!timestamp && !actor && !event && !detail) {
      continue;
    }

    logs.push({
      timestamp: timestamp,
      actor: actor,
      event: event,
      detail: detail,
    });
  }

  logs.sort(function (a, b) {
    return String(b.timestamp).localeCompare(String(a.timestamp));
  });

  return logs;
}

function getOrCreateSubFolder(parentFolder, name) {
  const iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) {
    return iter.next();
  }
  return parentFolder.createFolder(name);
}

function createDriveSnapshot(actor) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const rootFolder = DriveApp.getRootFolder();
  const appFolder = getOrCreateSubFolder(rootFolder, '쌤PC');
  const backupFolder = getOrCreateSubFolder(appFolder, '쌤PC 백업');

  const now = new Date();
  const tsLabel = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd_HHmmss');
  const fileName = '쌤PC_백업_' + tsLabel;
  const sourceFile = DriveApp.getFileById(ss.getId());
  const copied = sourceFile.makeCopy(fileName, backupFolder);

  const actorName = String(actor || '관리자').trim() || '관리자';
  appendAuditLogEntry({
    timestamp: now.toISOString(),
    actor: actorName,
    event: '수동 백업',
    detail: 'Google Drive 스냅샷 생성 (' + fileName + ' · 내 드라이브 > 쌤PC > 쌤PC 백업)',
  });

  return {
    name: copied.getName(),
    id: copied.getId(),
    url: copied.getUrl(),
    folder: '내 드라이브 > 쌤PC > 쌤PC 백업',
  };
}

function listDriveBackups() {
  const rootFolder = DriveApp.getRootFolder();
  const appFolder = getOrCreateSubFolder(rootFolder, '쌤PC');
  const backupFolder = getOrCreateSubFolder(appFolder, '쌤PC 백업');
  const files = backupFolder.getFiles();
  const list = [];
  while (files.hasNext()) {
    const file = files.next();
    const name = file.getName();
    const dateCreated = file.getDateCreated();
    const type = name.indexOf('자동') !== -1 ? '자동백업' : '영구스냅샷';
    list.push({
      id: file.getId(),
      name: name,
      type: type,
      createdAt: dateCreated instanceof Date ? dateCreated.toISOString() : String(dateCreated)
    });
  }
  list.sort(function(a, b) {
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
  return list;
}

function deleteDriveBackup(fileId, actorName) {
  const file = DriveApp.getFileById(fileId);
  const fileName = file.getName();
  file.setTrashed(true);

  const actorNameClean = String(actorName || '관리자').trim() || '관리자';
  appendAuditLogEntry({
    timestamp: new Date().toISOString(),
    actor: actorNameClean,
    event: '백업 삭제',
    detail: 'Google Drive 백업 파일 삭제 (' + fileName + ')',
  });

  return {
    ok: true,
    name: fileName,
    backups: listDriveBackups(),
    auditLogs: getAuditLogsList()
  };
}

function restoreSpreadsheetFromBackup(backupFileId, actorName) {
  const targetSs = SpreadsheetApp.getActiveSpreadsheet();
  const backupSs = SpreadsheetApp.openById(backupFileId);
  const backupFileObj = DriveApp.getFileById(backupFileId);
  const backupName = backupFileObj.getName();

  const sheetNames = [REPORT_SHEET_NAME, TEACHER_SHEET_NAME, SETTINGS_SHEET_NAME, SYMPTOM_SHEET_NAME, AUDIT_SHEET_NAME];
  for (let i = 0; i < sheetNames.length; i++) {
    const sName = sheetNames[i];
    const srcSheet = backupSs.getSheetByName(sName);
    let targetSheet = targetSs.getSheetByName(sName);
    if (!targetSheet) {
      targetSheet = targetSs.insertSheet(sName);
    }
    targetSheet.clear();
    if (srcSheet && srcSheet.getLastRow() > 0) {
      const data = srcSheet.getDataRange().getValues();
      if (data.length > 0) {
        targetSheet.getRange(1, 1, data.length, data[0].length).setValues(data);
        targetSheet.setFrozenRows(1);
        targetSheet.getRange(1, 1, 1, data[0].length).setFontWeight('bold');
      }
    }
  }

  const actorNameClean = String(actorName || '관리자').trim() || '관리자';
  appendAuditLogEntry({
    timestamp: new Date().toISOString(),
    actor: actorNameClean,
    event: '데이터 복원',
    detail: 'Google Drive 백업 스냅샷 복원 완료 (' + backupName + ')',
  });

  const adminPin = getAdminPinValue();
  const symptoms = getSymptomsList();
  const vacation = getVacationSettings();
  const auditLogs = getAuditLogsList();
  const sheet = getOrCreateReportSheet();
  const lastRow = sheet.getLastRow();
  const tickets = [];
  if (lastRow > 1) {
    const rows = sheet.getRange(2, 1, lastRow - 1, REPORT_HEADERS.length).getValues();
    for (let j = 0; j < rows.length; j++) {
      const id = String(rows[j][0] || '').trim();
      if (!id) continue;
      tickets.push({
        id: id,
        createdAt: rows[j][1] instanceof Date ? rows[j][1].toISOString() : String(rows[j][1] || ''),
        teacherName: String(rows[j][2] || ''),
        department: String(rows[j][3] || ''),
        symptom: String(rows[j][4] || ''),
        status: String(rows[j][5] || '대기'),
        adminNote: String(rows[j][6] || ''),
      });
    }
    tickets.sort(function(a, b) {
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
  }

  return {
    ok: true,
    name: backupName,
    tickets: tickets,
    symptoms: symptoms,
    vacation: vacation,
    auditLogs: auditLogs,
    adminPin: adminPin
  };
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

    if (action === 'backups' || type === 'backups') {
      const backups = listDriveBackups();
      return jsonOutput({ ok: true, backups: backups, files: backups, items: backups });
    }

    if (action === 'auditLogs' || type === 'auditLogs') {
      const auditLogs = getAuditLogsList();
      return jsonOutput({ ok: true, auditLogs: auditLogs });
    }

    const adminPin = getAdminPinValue();
    const symptoms = getSymptomsList();
    const vacation = getVacationSettings();
    const auditLogs = getAuditLogsList();
    const sheet = getOrCreateReportSheet();
    const lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonOutput({
        ok: true,
        tickets: [],
        adminPin: adminPin,
        symptoms: symptoms,
        vacation: vacation,
        auditLogs: auditLogs,
      });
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

    return jsonOutput({
      ok: true,
      tickets: tickets,
      adminPin: adminPin,
      symptoms: symptoms,
      vacation: vacation,
      auditLogs: auditLogs,
    });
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

    if (action === 'appendAuditLog') {
      const savedLog = appendAuditLogEntry(body);
      return jsonOutput({ ok: true, log: savedLog });
    }

    if (action === 'createSnapshot') {
      const snapshot = createDriveSnapshot(body.actor);
      return jsonOutput({
        ok: true,
        name: snapshot.name,
        id: snapshot.id,
        url: snapshot.url,
        folder: snapshot.folder,
        auditLogs: getAuditLogsList(),
      });
    }

    if (action === 'backups') {
      const backups = listDriveBackups();
      return jsonOutput({ ok: true, backups: backups, files: backups, items: backups });
    }

    if (action === 'restoreFromBackup') {
      const result = restoreSpreadsheetFromBackup(body.id, body.actor);
      return jsonOutput(result);
    }

    if (action === 'deleteBackup') {
      const result = deleteDriveBackup(body.id, body.actor);
      return jsonOutput(result);
    }

    if (action === 'updatePin') {
      const updatedPin = setAdminPinValue(body.pin);
      return jsonOutput({ ok: true, adminPin: updatedPin });
    }

    if (action === 'saveVacation') {
      const savedVacation = saveVacationSettings(body);
      return jsonOutput({
        ok: true,
        vacation: savedVacation,
      });
    }

    if (action === 'saveSymptom') {
      const savedSymptom = saveSymptomItem(body);
      return jsonOutput({
        ok: true,
        symptom: savedSymptom,
        symptoms: getSymptomsList(),
      });
    }

    if (action === 'deleteSymptom') {
      const targetId = body.id || (body.symptom && body.symptom.id);
      const deleted = deleteSymptomItem(targetId, body.allSymptoms);
      if (!deleted) {
        return jsonOutput({ ok: false, error: 'Symptom not found' });
      }
      return jsonOutput({
        ok: true,
        id: String(targetId).trim(),
        symptoms: getSymptomsList(),
      });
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
