import { TEACHER_LIST, TeacherInfo } from '../data/teacherMap';
import { RecognitionSource } from '../types/ticket';

const SAVED_TEACHER_KEY = 'pc119_saved_teacher_code_v1';

// Korean initial consonants (초성) for instant name/department search
const CHOSUNG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

export function extractChosung(text: string): string {
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = Math.floor((code - 0xac00) / 588);
      result += CHOSUNG[idx];
    } else {
      result += text[i];
    }
  }
  return result;
}

export interface RecognitionResult {
  teacher: TeacherInfo | null;
  source: RecognitionSource | null;
}

/**
 * 최신 시트 명단과 기본 TEACHER_LIST를 통합 검색합니다.
 * 동일 코드/IP가 양쪽에 모두 있으면 최신 시트(primaryList) 정보를 우선 반환합니다.
 */
function buildLookupMaps(primaryList: TeacherInfo[]) {
  const byCode = new Map<string, TeacherInfo>();
  const byIp = new Map<string, TeacherInfo>();

  // Base static fallback first
  for (const t of TEACHER_LIST) {
    byCode.set(t.code.toLowerCase(), t);
    if (t.wiredIp && t.wiredIp !== '미등록') byIp.set(t.wiredIp, t);
    if (t.wirelessIp && t.wirelessIp !== '미등록') byIp.set(t.wirelessIp, t);
  }

  // Override / extend with live synced sheet teachers
  for (const t of primaryList) {
    if (t.code) byCode.set(t.code.toLowerCase(), t);
    if (t.wiredIp && t.wiredIp !== '미등록') byIp.set(t.wiredIp, t);
    if (t.wirelessIp && t.wirelessIp !== '미등록') byIp.set(t.wirelessIp, t);
  }

  return { byCode, byIp };
}

export function findTeacherByCode(
  code: string,
  teachers: TeacherInfo[] = TEACHER_LIST
): TeacherInfo | null {
  const cleaned = code.trim().toLowerCase();
  if (!cleaned) return null;
  const { byCode } = buildLookupMaps(teachers);
  return byCode.get(cleaned) || null;
}

/**
 * 3중 자동 인식 엔진 (정적/캐시 명단 + 시트 최신 명단 통합 매칭):
 * 1차: URL 쿼리 파라미터 (?c=t001, ?code=t001, ?t=t001, ?ip=10.65.77.2)
 * 2차: 브라우저 localStorage 자동 기억
 * 3차: 미인식 시 null 반환 -> 교원 초성/이름/부서/IP 즉시 선택
 */
export function resolveInitialTeacher(
  teachers: TeacherInfo[] = TEACHER_LIST
): RecognitionResult {
  if (typeof window === 'undefined') {
    return { teacher: null, source: null };
  }

  const { byCode, byIp } = buildLookupMaps(teachers);
  const params = new URLSearchParams(window.location.search);

  const codeParam = (
    params.get('c') ||
    params.get('code') ||
    params.get('t') ||
    ''
  )
    .trim()
    .toLowerCase();

  if (codeParam) {
    const matchedByCode = byCode.get(codeParam);
    if (matchedByCode) {
      saveTeacherCode(matchedByCode.code);
      return { teacher: matchedByCode, source: 'url_code' };
    }
  }

  const ipParam = (params.get('ip') || '').trim();
  if (ipParam) {
    const matchedByIp = byIp.get(ipParam);
    if (matchedByIp) {
      saveTeacherCode(matchedByIp.code);
      return { teacher: matchedByIp, source: 'url_ip' };
    }
  }

  try {
    const savedCode = localStorage.getItem(SAVED_TEACHER_KEY);
    if (savedCode) {
      const matchedSaved = byCode.get(savedCode.trim().toLowerCase());
      if (matchedSaved) {
        return { teacher: matchedSaved, source: 'local_storage' };
      }
    }
  } catch {
    // Ignore storage restriction errors
  }

  return { teacher: null, source: null };
}

export function saveTeacherCode(code: string): void {
  try {
    localStorage.setItem(SAVED_TEACHER_KEY, code);
  } catch {
    // Ignore storage restriction errors
  }
}

export function clearSavedTeacherCode(): void {
  try {
    localStorage.removeItem(SAVED_TEACHER_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}

export function getDepartmentsFromList(teachers: TeacherInfo[]): string[] {
  return Array.from(new Set(teachers.map((t) => t.department)));
}

export function filterTeachers(
  query: string,
  department: string,
  teachers: TeacherInfo[] = TEACHER_LIST
): TeacherInfo[] {
  const trimmed = query.trim().toLowerCase();
  const isChosungOnly = trimmed.length > 0 && /^[ㄱ-ㅎ\s]+$/.test(trimmed);

  return teachers.filter((t) => {
    if (department !== '전체' && t.department !== department) {
      return false;
    }
    if (!trimmed) {
      return true;
    }

    if (isChosungOnly) {
      const nameCho = extractChosung(t.name);
      const deptCho = extractChosung(t.department);
      return nameCho.includes(trimmed) || deptCho.includes(trimmed);
    }

    return (
      t.name.toLowerCase().includes(trimmed) ||
      t.department.toLowerCase().includes(trimmed) ||
      t.code.toLowerCase().includes(trimmed) ||
      t.wiredIp.toLowerCase().includes(trimmed) ||
      t.wirelessIp.toLowerCase().includes(trimmed)
    );
  });
}

export function buildPersonalUrl(teacherCode: string): string {
  if (typeof window === 'undefined') {
    return `?code=${teacherCode}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('code', teacherCode);
  return url.toString();
}

export function downloadWindowsShortcut(teacher: TeacherInfo): void {
  const targetUrl = buildPersonalUrl(teacher.code);
  const content = `[InternetShortcut]\r\nURL=${targetUrl}\r\n`;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PC119_고장신고_${teacher.name}(${teacher.code}).url`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function recognitionSourceLabel(source: RecognitionSource | null): string {
  switch (source) {
    case 'url_code':
      return '전용 링크 자동 인식';
    case 'url_ip':
      return 'IP 파라미터 자동 인식';
    case 'local_storage':
      return '브라우저 자동 기억';
    case 'manual':
      return '직접 선택 (자동 기억됨)';
    default:
      return '미인식';
  }
}
