import { TEACHER_LIST, TeacherInfo } from '../data/teacherMap';
import {
  AppendAuditLogInput,
  AuditLogEntry,
  CreateTicketInput,
  DEFAULT_SYMPTOMS,
  DEFAULT_VACATION_SETTINGS,
  parseTicketStatus,
  RepairTicket,
  SaveSymptomInput,
  STATUS_META,
  SymptomItem,
  TicketStatus,
  VacationSettings,
} from '../types/ticket';
import {
  normalizeSymptomColorKey,
  normalizeSymptomIconKey,
} from '../utils/symptomAppearance';

const GAS_URL_STORAGE_KEY = 'pc119_gas_webapp_url_v1';
const LOCAL_TICKETS_STORAGE_KEY = 'pc119_local_tickets_v2';
const LEGACY_ADMIN_PIN_STORAGE_KEY = 'pc119_admin_pin_v1';
export const CACHED_TEACHERS_STORAGE_KEY = 'pc119_cached_teachers';
export const CACHED_SYMPTOMS_STORAGE_KEY = 'pc119_cached_symptoms_v1';
export const CACHED_VACATION_STORAGE_KEY = 'pc119_cached_vacation_v1';
export const CACHED_AUDIT_LOGS_STORAGE_KEY = 'pc119_cached_audit_logs_v1';

export const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbwjfRqj5za0UVLKxiTvSEPHX1z_2kLgP3oGpVCXD3EJ2QYpIewG5tvLKM8XXKxMgXSo/exec';
export const DEFAULT_ADMIN_PIN = '2058';

let latestServerAdminPin: string | null = null;

function extractAdminPin(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  const settings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Record<string, unknown>)
      : null;

  const candidate = obj.adminPin ?? settings?.ADMIN_PIN ?? obj.pin;
  if (candidate === undefined || candidate === null) return null;
  const normalized = String(candidate).trim();
  return normalized || null;
}

function clearLegacyAdminPinStorage(): void {
  try {
    localStorage.removeItem(LEGACY_ADMIN_PIN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function normalizeTeacherList(raw: unknown): TeacherInfo[] {
  if (!Array.isArray(raw)) return [];
  const result: TeacherInfo[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const code = String(obj.code ?? '').trim();
    const name = String(obj.name ?? '').trim();
    if (!code && !name) continue;
    result.push({
      code,
      name,
      department: String(obj.department ?? '').trim() || '미지정',
    });
  }
  return result;
}

function normalizeTicket(raw: unknown): RepairTicket | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = String(obj.id ?? '').trim();
  if (!id) return null;

  // Gracefully support both new `symptom` field and legacy `category`/`description` records
  const symptomRaw = String(obj.symptom ?? '').trim();
  const legacyCategory = String(obj.category ?? '').trim();
  const legacyDesc = String(obj.description ?? '').trim();
  const symptom =
    symptomRaw ||
    (legacyCategory && legacyDesc && legacyDesc !== legacyCategory
      ? `${legacyCategory} · ${legacyDesc}`
      : legacyCategory || legacyDesc || 'PC 점검 요청');

  return {
    id,
    createdAt: String(obj.createdAt ?? '').trim() || new Date().toISOString(),
    teacherCode: obj.teacherCode ? String(obj.teacherCode).trim() : undefined,
    teacherName: String(obj.teacherName ?? '').trim(),
    department: String(obj.department ?? '').trim(),
    symptom,
    status: parseTicketStatus(obj.status),
    adminNote: String(obj.adminNote ?? '').trim(),
  };
}

function normalizeSymptomList(raw: unknown): SymptomItem[] {
  if (!Array.isArray(raw)) return DEFAULT_SYMPTOMS;
  const map = new Map<string, SymptomItem>();
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = String(obj.title ?? '').trim();
    const id = String(obj.id ?? '').trim() || `sym_${i + 1}`;
    if (!title) continue;
    const parsedOrder = Number(obj.order);
    const activeRaw = String(obj.active ?? 'Y').trim().toUpperCase();
    if (!map.has(id)) {
      map.set(id, {
        id,
        order: Number.isFinite(parsedOrder) && parsedOrder > 0 ? parsedOrder : i + 1,
        title,
        subtitle: String(obj.subtitle ?? '').trim(),
        icon: normalizeSymptomIconKey(obj.icon),
        color: normalizeSymptomColorKey(obj.color),
        active: activeRaw === 'N' ? 'N' : 'Y',
      });
    }
  }

  const list = Array.from(map.values());
  return list.sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.id.localeCompare(b.id);
  });
}

export function getInitialSymptoms(): SymptomItem[] {
  try {
    const raw = localStorage.getItem(CACHED_SYMPTOMS_STORAGE_KEY);
    if (raw) {
      const parsed = normalizeSymptomList(JSON.parse(raw));
      if (parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to default symptoms
  }
  return DEFAULT_SYMPTOMS;
}

export function saveCachedSymptoms(symptoms: SymptomItem[]): void {
  try {
    localStorage.setItem(CACHED_SYMPTOMS_STORAGE_KEY, JSON.stringify(symptoms));
  } catch {
    // Ignore storage restriction errors
  }
}

function normalizeVacationSettings(raw: unknown): VacationSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_VACATION_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const rawActive = obj.active;
  const active =
    rawActive === true ||
    String(rawActive ?? '').trim().toUpperCase() === 'Y' ||
    String(rawActive ?? '').trim().toLowerCase() === 'true';
  const title =
    String(obj.title ?? '').trim() || DEFAULT_VACATION_SETTINGS.title;
  const message =
    String(obj.message ?? '').trim() || DEFAULT_VACATION_SETTINGS.message;

  return { active, title, message };
}

export function getInitialVacationSettings(): VacationSettings {
  try {
    const raw = localStorage.getItem(CACHED_VACATION_STORAGE_KEY);
    if (raw) {
      return normalizeVacationSettings(JSON.parse(raw));
    }
  } catch {
    // Fall back to default vacation settings
  }
  return { ...DEFAULT_VACATION_SETTINGS };
}

export function saveCachedVacationSettings(vacation: VacationSettings): void {
  try {
    localStorage.setItem(CACHED_VACATION_STORAGE_KEY, JSON.stringify(vacation));
  } catch {
    // Ignore storage restriction errors
  }
}

export function getInitialTeachers(): {
  teachers: TeacherInfo[];
  source: 'cache' | 'static';
} {
  try {
    const raw = localStorage.getItem(CACHED_TEACHERS_STORAGE_KEY);
    if (raw) {
      const parsed = normalizeTeacherList(JSON.parse(raw));
      if (parsed.length > 0) {
        return { teachers: parsed, source: 'cache' };
      }
    }
  } catch {
    // Ignore storage errors and fall back to static TEACHER_LIST
  }
  return { teachers: TEACHER_LIST, source: 'static' };
}

export function saveCachedTeachers(teachers: TeacherInfo[]): void {
  try {
    localStorage.setItem(CACHED_TEACHERS_STORAGE_KEY, JSON.stringify(teachers));
  } catch {
    // Ignore storage restriction errors
  }
}

export interface FetchTeachersResult {
  ok: boolean;
  teachers: TeacherInfo[];
  source: 'gas' | 'cache' | 'static';
  error?: string;
}

export async function fetchTeachersFromSheet(
  overrideUrl?: string
): Promise<FetchTeachersResult> {
  const gasUrl = (overrideUrl !== undefined ? overrideUrl : getGasWebAppUrl()).trim();

  if (!gasUrl) {
    const initial = getInitialTeachers();
    return {
      ok: false,
      teachers: initial.teachers,
      source: initial.source,
      error: 'Google Apps Script 웹 앱 URL이 설정되어 있지 않습니다.',
    };
  }

  try {
    const separator = gasUrl.includes('?') ? '&' : '?';
    const response = await fetch(
      `${gasUrl}${separator}type=teachers&t=${Date.now()}`,
      {
        method: 'GET',
        redirect: 'follow',
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const extractedPin = extractAdminPin(data);
    if (extractedPin) {
      setAdminPin(extractedPin);
    }

    const isSuccess = Boolean(data && (data.success === true || data.ok === true));
    if (!isSuccess || !Array.isArray(data.teachers)) {
      throw new Error(
        data?.error ||
          '응답에 teachers 배열이 없습니다. 최신 Code.gs로 재배포했는지 확인해 주세요.'
      );
    }

    const normalized = normalizeTeacherList(data.teachers);
    if (normalized.length === 0) {
      throw new Error('교원명단 시트가 비어 있습니다.');
    }

    saveCachedTeachers(normalized);
    return {
      ok: true,
      teachers: normalized,
      source: 'gas',
    };
  } catch (err) {
    const fallback = getInitialTeachers();
    return {
      ok: false,
      teachers: fallback.teachers,
      source: fallback.source,
      error:
        err instanceof Error
          ? `교원명단 시트 동기화 실패 (${err.message})`
          : '교원명단 시트 동기화에 실패했습니다.',
    };
  }
}

export function getGasWebAppUrl(): string {
  const envUrl = (
    import.meta.env.VITE_PC119_GAS_URL as string | undefined
  )?.trim();
  try {
    const saved = localStorage.getItem(GAS_URL_STORAGE_KEY)?.trim();
    if (saved) return saved;
  } catch {
    // Ignore storage restriction errors
  }
  return envUrl || DEFAULT_GAS_WEBAPP_URL;
}

export function setGasWebAppUrl(url: string): void {
  try {
    const cleaned = url.trim();
    if (cleaned) {
      localStorage.setItem(GAS_URL_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(GAS_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function getAdminPin(): string {
  return latestServerAdminPin || DEFAULT_ADMIN_PIN;
}

export function setAdminPin(pin: string): void {
  const cleaned = String(pin ?? '').trim();
  if (cleaned) {
    latestServerAdminPin = cleaned;
  }
  clearLegacyAdminPinStorage();
}

export async function updateAdminPinOnSheet(
  newPin: string,
  overrideUrl?: string
): Promise<{ ok: boolean; mode: 'gas' | 'local'; message: string }> {
  const cleaned = newPin.trim();
  if (!cleaned) {
    return {
      ok: false,
      mode: 'local',
      message: '변경할 PIN 번호를 입력해 주세요.',
    };
  }

  setAdminPin(cleaned);
  const gasUrl = (overrideUrl !== undefined ? overrideUrl : getGasWebAppUrl()).trim();

  if (!gasUrl) {
    return {
      ok: true,
      mode: 'local',
      message: '관리자 PIN 번호가 이 브라우저에 저장되었습니다 (GAS 미연결 상태).',
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'updatePin',
        pin: cleaned,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(
        data?.error ||
          '시트 PIN 업데이트에 실패했습니다. 최신 Code.gs로 재배포했는지 확인해 주세요.'
      );
    }

    const extractedPin = extractAdminPin(data);
    if (extractedPin) {
      setAdminPin(extractedPin);
    }

    return {
      ok: true,
      mode: 'gas',
      message: '관리자 PIN 번호가 구글 시트(설정 탭)에 저장되었습니다.',
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'gas',
      message:
        err instanceof Error
          ? `구글 시트 PIN 저장 실패 (${err.message})`
          : '구글 시트 PIN 저장에 실패했습니다.',
    };
  }
}

export async function fetchServerAdminPin(): Promise<string> {
  clearLegacyAdminPinStorage();
  const gasUrl = getGasWebAppUrl();

  if (!gasUrl) {
    return latestServerAdminPin || DEFAULT_ADMIN_PIN;
  }

  try {
    const separator = gasUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${gasUrl}${separator}action=list&t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow',
    });

    if (response.ok) {
      const data = await response.json();
      const extractedPin = extractAdminPin(data);
      if (extractedPin) {
        setAdminPin(extractedPin);
        return extractedPin;
      }
    }
  } catch {
    // Fall back to latest synced server PIN or default PIN on network error
  }

  return latestServerAdminPin || DEFAULT_ADMIN_PIN;
}

export async function verifyAdminPin(
  inputPin: string
): Promise<{
  valid: boolean;
  serverPin?: string;
  verifiedBy: 'gas_verify' | 'gas' | 'default';
}> {
  const cleanedInput = String(inputPin ?? '').trim();
  if (!cleanedInput) {
    return {
      valid: false,
      serverPin: latestServerAdminPin || DEFAULT_ADMIN_PIN,
      verifiedBy: latestServerAdminPin ? 'gas' : 'default',
    };
  }

  const gasUrl = getGasWebAppUrl();
  if (gasUrl) {
    try {
      const separator = gasUrl.includes('?') ? '&' : '?';
      const response = await fetch(
        `${gasUrl}${separator}action=verifyPin&pin=${encodeURIComponent(
          cleanedInput
        )}&t=${Date.now()}`,
        {
          method: 'GET',
          redirect: 'follow',
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data && data.ok === true && typeof data.valid === 'boolean') {
          return {
            valid: data.valid,
            verifiedBy: 'gas_verify',
          };
        }
      }
    } catch {
      // Fall back to action=list fetchServerAdminPin()
    }
  }

  const serverPin = await fetchServerAdminPin();
  return {
    valid: String(serverPin).trim() === cleanedInput,
    serverPin,
    verifiedBy: latestServerAdminPin ? 'gas' : 'default',
  };
}

function readLocalTickets(): RepairTicket[] {
  try {
    const raw = localStorage.getItem(LOCAL_TICKETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeTicket)
      .filter((t): t is RepairTicket => t !== null);
  } catch {
    return [];
  }
}

function writeLocalTickets(tickets: RepairTicket[]): void {
  try {
    localStorage.setItem(LOCAL_TICKETS_STORAGE_KEY, JSON.stringify(tickets));
  } catch {
    // Ignore storage restriction errors
  }
}

function generateTicketId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PC-${yy}${mm}${dd}-${rand}`;
}

export interface ApiFetchResult {
  tickets: RepairTicket[];
  mode: 'gas' | 'local';
  adminPin?: string;
  symptoms?: SymptomItem[];
  vacation?: VacationSettings;
  auditLogs?: AuditLogEntry[];
  error?: string;
}

export async function fetchTickets(): Promise<ApiFetchResult> {
  const gasUrl = getGasWebAppUrl();

  if (!gasUrl) {
    const local = readLocalTickets().sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return {
      tickets: local,
      mode: 'local',
      adminPin: latestServerAdminPin || DEFAULT_ADMIN_PIN,
      symptoms: getInitialSymptoms(),
      vacation: getInitialVacationSettings(),
      auditLogs: getInitialAuditLogs(),
    };
  }

  try {
    const separator = gasUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${gasUrl}${separator}action=list&t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const extractedPin = extractAdminPin(data);
    if (extractedPin) {
      setAdminPin(extractedPin);
    }

    let syncedSymptoms: SymptomItem[] | undefined;
    if (Array.isArray(data?.symptoms)) {
      const normalized = normalizeSymptomList(data.symptoms);
      syncedSymptoms = normalized;
      saveCachedSymptoms(normalized);
    }

    let syncedVacation: VacationSettings | undefined;
    if (data?.vacation && typeof data.vacation === 'object') {
      const normalizedVac = normalizeVacationSettings(data.vacation);
      syncedVacation = normalizedVac;
      saveCachedVacationSettings(normalizedVac);
    }

    let syncedAuditLogs: AuditLogEntry[] | undefined;
    if (Array.isArray(data?.auditLogs)) {
      const normalizedLogs = normalizeAuditLogList(data.auditLogs);
      syncedAuditLogs = normalizedLogs;
      saveCachedAuditLogs(normalizedLogs);
    }

    if (!data.ok || !Array.isArray(data.tickets)) {
      throw new Error(data.error || 'Google Apps Script 응답 형식이 올바르지 않습니다.');
    }

    const tickets = data.tickets
      .map(normalizeTicket)
      .filter((t: RepairTicket | null): t is RepairTicket => t !== null);

    writeLocalTickets(tickets);
    return {
      tickets,
      mode: 'gas',
      adminPin: extractedPin || latestServerAdminPin || DEFAULT_ADMIN_PIN,
      symptoms: syncedSymptoms ?? getInitialSymptoms(),
      vacation: syncedVacation ?? getInitialVacationSettings(),
      auditLogs: syncedAuditLogs ?? getInitialAuditLogs(),
    };
  } catch (err) {
    const fallback = readLocalTickets().sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return {
      tickets: fallback,
      mode: 'gas',
      adminPin: latestServerAdminPin || DEFAULT_ADMIN_PIN,
      symptoms: getInitialSymptoms(),
      vacation: getInitialVacationSettings(),
      auditLogs: getInitialAuditLogs(),
      error:
        err instanceof Error
          ? `GAS 서버 연결 실패 (${err.message}). 마지막 캐시 데이터를 표시합니다.`
          : 'GAS 서버 연결에 실패했습니다.',
    };
  }
}

export async function saveVacationSettings(input: VacationSettings): Promise<{
  ok: boolean;
  vacation: VacationSettings;
  mode: 'gas' | 'local';
  error?: string;
}> {
  const normalized: VacationSettings = {
    active: Boolean(input.active),
    title: input.title.trim() || DEFAULT_VACATION_SETTINGS.title,
    message: input.message.trim() || DEFAULT_VACATION_SETTINGS.message,
  };

  saveCachedVacationSettings(normalized);
  const gasUrl = getGasWebAppUrl();

  if (!gasUrl) {
    return {
      ok: true,
      vacation: normalized,
      mode: 'local',
    };
  }

  try {
    const modeCode = normalized.active ? 'Y' : 'N';
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'saveVacation',
        active: modeCode,
        title: normalized.title,
        message: normalized.message,
        vacation: {
          active: modeCode,
          title: normalized.title,
          message: normalized.message,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(
        data?.error ||
          '부재중 안내 설정 저장에 실패했습니다. 최신 Code.gs로 재배포했는지 확인해 주세요.'
      );
    }

    const synced =
      data.vacation && typeof data.vacation === 'object'
        ? normalizeVacationSettings(data.vacation)
        : normalized;
    saveCachedVacationSettings(synced);

    return {
      ok: true,
      vacation: synced,
      mode: 'gas',
    };
  } catch (err) {
    return {
      ok: false,
      vacation: normalized,
      mode: 'gas',
      error:
        err instanceof Error
          ? `구글 시트 부재중 설정 저장 실패 (${err.message})`
          : '구글 시트 부재중 설정 저장에 실패했습니다.',
    };
  }
}

export async function saveSymptom(input: SaveSymptomInput): Promise<{
  ok: boolean;
  symptom?: SymptomItem;
  symptoms: SymptomItem[];
  mode: 'gas' | 'local';
  error?: string;
}> {
  const currentList = getInitialSymptoms();
  const id = (input.id || '').trim() || `sym_${Date.now()}`;
  const normalizedItem: SymptomItem = {
    id,
    order: Number.isFinite(input.order) && input.order > 0 ? input.order : currentList.length + 1,
    title: input.title.trim(),
    subtitle: input.subtitle.trim(),
    icon: normalizeSymptomIconKey(input.icon),
    color: normalizeSymptomColorKey(input.color),
    active: input.active === 'N' ? 'N' : 'Y',
  };

  if (!normalizedItem.title) {
    return {
      ok: false,
      symptoms: currentList,
      mode: getGasWebAppUrl() ? 'gas' : 'local',
      error: '증상 제목을 입력해 주세요.',
    };
  }

  const nextLocal = normalizeSymptomList([
    ...currentList.filter((item) => item.id !== normalizedItem.id),
    normalizedItem,
  ]);
  saveCachedSymptoms(nextLocal);

  const gasUrl = getGasWebAppUrl();
  if (!gasUrl) {
    return {
      ok: true,
      symptom: normalizedItem,
      symptoms: nextLocal,
      mode: 'local',
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'saveSymptom',
        symptom: normalizedItem,
        allSymptoms: nextLocal,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText})`);
    }

    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(
        data?.error ||
          '증상 저장에 실패했습니다. 최신 Code.gs로 재배포했는지 확인해 주세요.'
      );
    }

    const syncedList = Array.isArray(data.symptoms)
      ? normalizeSymptomList(data.symptoms)
      : nextLocal;
    saveCachedSymptoms(syncedList);

    return {
      ok: true,
      symptom: normalizedItem,
      symptoms: syncedList,
      mode: 'gas',
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('[GAS saveSymptom Error]', err, 'Target GAS URL:', gasUrl);
    return {
      ok: false,
      symptom: normalizedItem,
      symptoms: nextLocal,
      mode: 'gas',
      error: `구글 시트 증상 저장 실패: ${errorMsg} [요청 URL: ${gasUrl}]`,
    };
  }
}

export async function deleteSymptom(id: string): Promise<{
  ok: boolean;
  symptoms: SymptomItem[];
  mode: 'gas' | 'local';
  error?: string;
}> {
  const cleanedId = String(id || '').trim();
  const currentList = getInitialSymptoms();
  const nextLocal = normalizeSymptomList(currentList.filter((item) => item.id !== cleanedId));
  saveCachedSymptoms(nextLocal);

  const gasUrl = getGasWebAppUrl();
  if (!gasUrl) {
    return {
      ok: true,
      symptoms: nextLocal,
      mode: 'local',
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'deleteSymptom',
        id: cleanedId,
        allSymptoms: nextLocal,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText})`);
    }

    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(
        data?.error ||
          '증상 삭제에 실패했습니다. 최신 Code.gs로 재배포했는지 확인해 주세요.'
      );
    }

    const syncedList = Array.isArray(data.symptoms)
      ? normalizeSymptomList(data.symptoms)
      : nextLocal;
    saveCachedSymptoms(syncedList);

    return {
      ok: true,
      symptoms: syncedList,
      mode: 'gas',
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('[GAS deleteSymptom Error]', err, 'Target GAS URL:', gasUrl);
    return {
      ok: false,
      symptoms: nextLocal,
      mode: 'gas',
      error: `구글 시트 증상 삭제 실패: ${errorMsg} [요청 URL: ${gasUrl}]`,
    };
  }
}

export async function createTicket(
  input: CreateTicketInput
): Promise<{ ticket: RepairTicket; mode: 'gas' | 'local'; warning?: string }> {
  const nowIso = new Date().toISOString();
  const ticket: RepairTicket = {
    id: generateTicketId(),
    createdAt: nowIso,
    teacherCode: input.teacherCode,
    teacherName: input.teacherName,
    department: input.department,
    symptom: input.symptom.trim(),
    status: 'pending',
    adminNote: '',
  };

  const gasUrl = getGasWebAppUrl();

  // Save locally first for instant UX
  const existing = readLocalTickets();
  writeLocalTickets([ticket, ...existing]);

  if (!gasUrl) {
    return { ticket, mode: 'local' };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'create',
        ticket: {
          ...ticket,
          statusLabel: STATUS_META[ticket.status].sheetLabel,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.ok) {
      throw new Error(data.error || '점검 요청 저장 실패');
    }

    return { ticket, mode: 'gas' };
  } catch (err) {
    return {
      ticket,
      mode: 'gas',
      warning:
        err instanceof Error
          ? `GAS 전송 중 오류가 발생해 로컬에 임시 저장되었습니다 (${err.message}).`
          : 'GAS 전송 오류가 발생해 로컬에 임시 저장되었습니다.',
    };
  }
}

export async function updateTicketStatus(
  id: string,
  status: TicketStatus,
  adminNote: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanedNote = adminNote.trim();
  const local = readLocalTickets().map((t) =>
    t.id === id
      ? {
          ...t,
          status,
          adminNote: cleanedNote,
        }
      : t
  );
  writeLocalTickets(local);

  const gasUrl = getGasWebAppUrl();
  if (!gasUrl) {
    return { ok: true };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'update',
        id,
        status,
        statusLabel: STATUS_META[status].sheetLabel,
        adminNote: cleanedNote,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.ok) {
      throw new Error(data.error || '상태 업데이트 실패');
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'GAS 업데이트 실패',
    };
  }
}

export async function deleteTicket(id: string): Promise<{ ok: boolean; error?: string }> {
  const local = readLocalTickets().filter((t) => t.id !== id);
  writeLocalTickets(local);

  const gasUrl = getGasWebAppUrl();
  if (!gasUrl) {
    return { ok: true };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'delete',
        id,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data.ok) {
      throw new Error(data.error || '삭제 실패');
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'GAS 삭제 실패',
    };
  }
}

export async function testGasConnection(
  url: string
): Promise<{ ok: boolean; count?: number; message: string }> {
  const cleaned = url.trim();
  if (!cleaned) {
    return { ok: false, message: '웹 앱 URL을 입력해 주세요.' };
  }
  try {
    const separator = cleaned.includes('?') ? '&' : '?';
    const response = await fetch(`${cleaned}${separator}action=list&t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!response.ok) {
      return { ok: false, message: `서버 응답 오류 (HTTP ${response.status})` };
    }
    const data = await response.json();
    const extractedPin = extractAdminPin(data);
    if (extractedPin) {
      setAdminPin(extractedPin);
    }
    if (data && data.ok && Array.isArray(data.tickets)) {
      return {
        ok: true,
        count: data.tickets.length,
        message: `연결 성공 · 현재 점검 요청 ${data.tickets.length}건 확인됨`,
      };
    }
    return {
      ok: false,
      message: data?.error || '응답 형식이 PC119 GAS 규격과 일치하지 않습니다.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `연결 실패: ${err.message} (배포 시 액세스 권한을 "모든 사용자"로 설정했는지 확인하세요)`
          : '연결에 실패했습니다.',
    };
  }
}

export function exportTicketsToCsv(tickets: RepairTicket[]): void {
  const headers = [
    '접수ID',
    '접수일시',
    '교원명',
    '교무실',
    '증상',
    '상태',
    '방문안내메모',
  ];

  const escape = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;

  const rows = tickets.map((t) => [
    t.id,
    formatKoreanDateTime(t.createdAt),
    t.teacherName,
    t.department,
    t.symptom,
    STATUS_META[t.status].sheetLabel,
    t.adminNote,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `PC119_점검요청내역_${today}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatKoreanDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}.${dd} ${hh}:${mi}`;
}

export function formatAuditDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd} ${hh}:${mi}:${ss}`;
}

function normalizeAuditLogEntry(raw: unknown): AuditLogEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const timestamp = String(obj.timestamp ?? obj['일시'] ?? '').trim();
  const actor = String(obj.actor ?? obj['작업자'] ?? '').trim() || '시스템';
  const event = String(obj.event ?? obj['구분'] ?? '').trim() || '기타';
  const detail = String(obj.detail ?? obj['상세내용'] ?? '').trim();

  if (!timestamp && !detail && !event) return null;

  return {
    timestamp: timestamp || new Date().toISOString(),
    actor,
    event,
    detail,
  };
}

function normalizeAuditLogList(raw: unknown): AuditLogEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeAuditLogEntry)
    .filter((entry): entry is AuditLogEntry => entry !== null)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function getInitialAuditLogs(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(CACHED_AUDIT_LOGS_STORAGE_KEY);
    if (raw) {
      return normalizeAuditLogList(JSON.parse(raw));
    }
  } catch {
    // Ignore storage restriction errors
  }
  return [];
}

export function saveCachedAuditLogs(logs: AuditLogEntry[]): void {
  try {
    const capped = normalizeAuditLogList(logs).slice(0, 500);
    localStorage.setItem(CACHED_AUDIT_LOGS_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage restriction errors
  }
}

export async function appendAuditLog(input: AppendAuditLogInput): Promise<{
  ok: boolean;
  log: AuditLogEntry;
  logs: AuditLogEntry[];
  mode: 'gas' | 'local';
  error?: string;
}> {
  const log: AuditLogEntry = {
    timestamp: input.timestamp?.trim() || new Date().toISOString(),
    actor: input.actor.trim() || '시스템',
    event: input.event.trim() || '기타',
    detail: input.detail.trim(),
  };

  const nextLocal = normalizeAuditLogList([log, ...getInitialAuditLogs()]);
  saveCachedAuditLogs(nextLocal);

  const gasUrl = getGasWebAppUrl();
  if (!gasUrl) {
    return {
      ok: true,
      log,
      logs: nextLocal,
      mode: 'local',
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'appendAuditLog',
        log,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(data?.error || '감사로그 기록 실패');
    }

    return {
      ok: true,
      log,
      logs: nextLocal,
      mode: 'gas',
    };
  } catch (err) {
    return {
      ok: false,
      log,
      logs: nextLocal,
      mode: 'gas',
      error: err instanceof Error ? err.message : '감사로그 전송 실패',
    };
  }
}

export async function fetchAuditLogs(): Promise<{
  ok: boolean;
  auditLogs: AuditLogEntry[];
  mode: 'gas' | 'local';
  error?: string;
}> {
  const gasUrl = getGasWebAppUrl();
  const cached = getInitialAuditLogs();

  if (!gasUrl) {
    return {
      ok: true,
      auditLogs: cached,
      mode: 'local',
    };
  }

  try {
    const separator = gasUrl.includes('?') ? '&' : '?';
    const response = await fetch(
      `${gasUrl}${separator}action=auditLogs&t=${Date.now()}`,
      {
        method: 'GET',
        redirect: 'follow',
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (Array.isArray(data?.auditLogs)) {
      const normalized = normalizeAuditLogList(data.auditLogs);
      saveCachedAuditLogs(normalized);
      return {
        ok: true,
        auditLogs: normalized,
        mode: 'gas',
      };
    }

    return {
      ok: true,
      auditLogs: cached,
      mode: 'gas',
    };
  } catch (err) {
    return {
      ok: false,
      auditLogs: cached,
      mode: 'gas',
      error:
        err instanceof Error
          ? `감사로그 불러오기 실패 (${err.message}). 캐시된 로그를 표시합니다.`
          : '감사로그 불러오기에 실패했습니다.',
    };
  }
}

export async function createDriveSnapshot(actor = '관리자'): Promise<{
  ok: boolean;
  name?: string;
  url?: string;
  auditLogs?: AuditLogEntry[];
  error?: string;
}> {
  const gasUrl = getGasWebAppUrl();
  if (!gasUrl) {
    return {
      ok: false,
      error:
        'Google Apps Script 웹 앱 URL이 설정되어 있지 않습니다. GAS API 설정을 확인해 주세요.',
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'createSnapshot',
        actor,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(
        data?.error || 'Google Drive 스냅샷 백업 생성에 실패했습니다.'
      );
    }

    const fileName =
      String(data.name || data.fileName || data.snapshot?.name || '').trim() ||
      `쌤PC_백업_${new Date().toISOString().slice(0, 10)}`;

    let syncedAuditLogs: AuditLogEntry[] | undefined;
    if (Array.isArray(data.auditLogs)) {
      syncedAuditLogs = normalizeAuditLogList(data.auditLogs);
      saveCachedAuditLogs(syncedAuditLogs);
    }

    return {
      ok: true,
      name: fileName,
      url: typeof data.url === 'string' ? data.url : undefined,
      auditLogs: syncedAuditLogs,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Google Drive 백업 실패 (${err.message})`
          : 'Google Drive 백업에 실패했습니다.',
    };
  }
}

export interface DriveBackupItem {
  id: string;
  name: string;
  type: string;
  createdAt: string;
}

export async function fetchDriveBackups(
  overrideUrl?: string
): Promise<{ ok: boolean; backups: DriveBackupItem[]; error?: string }> {
  const gasUrl = (overrideUrl !== undefined ? overrideUrl : getGasWebAppUrl()).trim();
  if (!gasUrl) {
    return {
      ok: false,
      backups: [],
      error: 'Google Apps Script 웹 앱 URL이 설정되어 있지 않습니다.',
    };
  }

  try {
    const separator = gasUrl.includes('?') ? '&' : '?';
    const response = await fetch(`${gasUrl}${separator}action=backups&t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow',
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText})`);
    }

    const data = await response.json();
    const rawList = data?.backups || data?.files || data?.items;
    if (!data || (!data.ok && !rawList) || !Array.isArray(rawList)) {
      throw new Error(
        data?.error ||
          `백업 목록 형식이 올바르지 않습니다. (응답 내용: ${JSON.stringify(data).slice(0, 120)})`
      );
    }

    const normalizedBackups: DriveBackupItem[] = rawList
      .map((item: any) => {
        if (!item || typeof item !== 'object') return null;
        const id = String(item.id || item.fileId || '').trim();
        const name = String(item.name || item.fileName || '쌤PC_백업').trim();
        if (!id && !name) return null;
        const rawDate = item.createdAt || item.dateCreated || item.date || new Date().toISOString();
        const type = String(
          item.type || (name.indexOf('자동') !== -1 ? '자동백업' : '영구스냅샷')
        ).trim();
        return {
          id: id || name,
          name,
          type,
          createdAt: rawDate instanceof Date ? rawDate.toISOString() : String(rawDate),
        };
      })
      .filter((b): b is DriveBackupItem => b !== null)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    return {
      ok: true,
      backups: normalizedBackups,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('[GAS fetchDriveBackups Error]', err, 'Target GAS URL:', gasUrl);
    return {
      ok: false,
      backups: [],
      error: `백업 목록 조회 실패 (${errorMsg}) [요청 URL: ${gasUrl}]`,
    };
  }
}

export async function restoreFromDriveBackup(
  id: string,
  name: string,
  actor = '관리자',
  overrideUrl?: string
): Promise<{
  ok: boolean;
  name?: string;
  tickets?: RepairTicket[];
  symptoms?: SymptomItem[];
  vacation?: VacationSettings;
  auditLogs?: AuditLogEntry[];
  adminPin?: string;
  error?: string;
}> {
  const gasUrl = (overrideUrl !== undefined ? overrideUrl : getGasWebAppUrl()).trim();
  if (!gasUrl) {
    return {
      ok: false,
      error: 'Google Apps Script 웹 앱 URL이 설정되어 있지 않습니다.',
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'restoreFromBackup',
        id,
        name,
        actor,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(data?.error || 'Google Drive 백업 복원에 실패했습니다.');
    }

    const restoredTickets = Array.isArray(data.tickets)
      ? data.tickets.map(normalizeTicket).filter((t: RepairTicket | null): t is RepairTicket => t !== null)
      : undefined;
    if (restoredTickets) {
      writeLocalTickets(restoredTickets);
    }

    const restoredSymptoms = Array.isArray(data.symptoms)
      ? normalizeSymptomList(data.symptoms)
      : undefined;
    if (restoredSymptoms) {
      saveCachedSymptoms(restoredSymptoms);
    }

    const restoredVacation =
      data.vacation && typeof data.vacation === 'object'
        ? normalizeVacationSettings(data.vacation)
        : undefined;
    if (restoredVacation) {
      saveCachedVacationSettings(restoredVacation);
    }

    let syncedAuditLogs: AuditLogEntry[] | undefined;
    if (Array.isArray(data.auditLogs)) {
      syncedAuditLogs = normalizeAuditLogList(data.auditLogs);
      saveCachedAuditLogs(syncedAuditLogs);
    }

    return {
      ok: true,
      name: data.name || name,
      tickets: restoredTickets,
      symptoms: restoredSymptoms,
      vacation: restoredVacation,
      auditLogs: syncedAuditLogs,
      adminPin: data.adminPin,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Google Drive 백업 복원 실패 (${err.message})`
          : 'Google Drive 백업 복원에 실패했습니다.',
    };
  }
}

export async function deleteDriveBackup(
  id: string,
  name: string,
  actor = '관리자',
  overrideUrl?: string
): Promise<{
  ok: boolean;
  name?: string;
  backups?: DriveBackupItem[];
  auditLogs?: AuditLogEntry[];
  error?: string;
}> {
  const gasUrl = (overrideUrl !== undefined ? overrideUrl : getGasWebAppUrl()).trim();
  if (!gasUrl) {
    return {
      ok: false,
      error: 'Google Apps Script 웹 앱 URL이 설정되어 있지 않습니다.',
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      redirect: 'follow',
      body: JSON.stringify({
        action: 'deleteBackup',
        id,
        name,
        actor,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data || !data.ok) {
      throw new Error(data?.error || 'Google Drive 백업 파일 삭제에 실패했습니다.');
    }

    let syncedLogs: AuditLogEntry[] | undefined;
    if (Array.isArray(data.auditLogs)) {
      syncedLogs = normalizeAuditLogList(data.auditLogs);
      saveCachedAuditLogs(syncedLogs);
    }

    return {
      ok: true,
      name: data.name || name,
      backups: Array.isArray(data.backups) ? data.backups : undefined,
      auditLogs: syncedLogs,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Google Drive 백업 삭제 실패 (${err.message})`
          : 'Google Drive 백업 삭제에 실패했습니다.',
    };
  }
}



