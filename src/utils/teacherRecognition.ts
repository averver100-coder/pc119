import { TEACHER_LIST, TeacherInfo } from '../data/teacherMap';
import { RecognitionSource } from '../types/ticket';

const SAVED_TEACHER_KEY = 'pc119_saved_teacher_code_v1';
export const SSAMPC_USER_NAME_KEY = 'ssampc_user_name';
export const SSAMPC_USER_DEPT_KEY = 'ssampc_user_dept';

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
 * 동일 코드가 양쪽에 모두 있으면 최신 시트(primaryList) 정보를 우선 반환합니다.
 */
function buildCodeMap(primaryList: TeacherInfo[]): Map<string, TeacherInfo> {
  const byCode = new Map<string, TeacherInfo>();
  for (const t of TEACHER_LIST) {
    byCode.set(t.code.toLowerCase(), t);
  }
  for (const t of primaryList) {
    if (t.code) {
      byCode.set(t.code.toLowerCase(), t);
    }
  }
  return byCode;
}

export function findTeacherByCode(
  code: string,
  teachers: TeacherInfo[] = TEACHER_LIST
): TeacherInfo | null {
  const cleaned = code.trim().toLowerCase();
  if (!cleaned) return null;
  return buildCodeMap(teachers).get(cleaned) || null;
}

export function hasSavedUserProfile(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(localStorage.getItem(SSAMPC_USER_NAME_KEY)?.trim());
  } catch {
    return false;
  }
}

export function saveTeacherIdentity(teacher: TeacherInfo): void {
  try {
    const cleanedName = teacher.name.trim();
    const cleanedDept = teacher.department.trim() || '미지정';
    if (cleanedName) {
      localStorage.setItem(SSAMPC_USER_NAME_KEY, cleanedName);
      localStorage.setItem(SSAMPC_USER_DEPT_KEY, cleanedDept);
    }
    if (teacher.code) {
      localStorage.setItem(SAVED_TEACHER_KEY, teacher.code);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function clearTeacherIdentity(): void {
  try {
    localStorage.removeItem(SSAMPC_USER_NAME_KEY);
    localStorage.removeItem(SSAMPC_USER_DEPT_KEY);
    localStorage.removeItem(SAVED_TEACHER_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}

/**
 * 교원 자동 인식 (URL 파라미터 ?c=코드 -> ssampc_user_name/dept localStorage -> 레거시 코드)
 */
export function resolveInitialTeacher(
  teachers: TeacherInfo[] = TEACHER_LIST
): RecognitionResult {
  if (typeof window === 'undefined') {
    return { teacher: null, source: null };
  }

  const byCode = buildCodeMap(teachers);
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
      saveTeacherIdentity(matchedByCode);
      return { teacher: matchedByCode, source: 'url_code' };
    }
  }

  try {
    const savedName = localStorage.getItem(SSAMPC_USER_NAME_KEY)?.trim();
    const savedDept = localStorage.getItem(SSAMPC_USER_DEPT_KEY)?.trim() || '';
    const savedCode = localStorage.getItem(SAVED_TEACHER_KEY)?.trim() || '';

    if (savedName) {
      if (savedCode) {
        const matchedCode = byCode.get(savedCode.toLowerCase());
        if (matchedCode && matchedCode.name === savedName) {
          return {
            teacher: {
              ...matchedCode,
              department: savedDept || matchedCode.department,
            },
            source: 'local_storage',
          };
        }
      }

      const matchedByName = teachers.find(
        (t) =>
          t.name === savedName &&
          (!savedDept || t.department === savedDept)
      );
      if (matchedByName) {
        return { teacher: matchedByName, source: 'local_storage' };
      }

      return {
        teacher: {
          code: savedCode && savedCode.startsWith('custom_') ? savedCode : `custom_${savedName}`,
          name: savedName,
          department: savedDept || '미지정',
        },
        source: 'local_storage',
      };
    }

    if (savedCode) {
      const matchedSaved = byCode.get(savedCode.toLowerCase());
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
      t.code.toLowerCase().includes(trimmed)
    );
  });
}

export function buildPersonalUrl(teacherCode: string): string {
  if (typeof window === 'undefined') {
    return `?c=${teacherCode}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('c', teacherCode);
  return url.toString();
}

export function downloadWindowsShortcut(teacher: TeacherInfo): void {
  const targetUrl = buildPersonalUrl(teacher.code);
  const content = `[InternetShortcut]\r\nURL=${targetUrl}\r\n`;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PC119_점검요청_${teacher.name}(${teacher.code}).url`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function recognitionSourceLabel(source: RecognitionSource | null): string {
  switch (source) {
    case 'url_code':
      return '전용 링크 자동 인식';
    case 'local_storage':
      return '브라우저 자동 기억';
    case 'manual':
      return '선택 완료 (자동 기억)';
    default:
      return '교원 미선택';
  }
}
