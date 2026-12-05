export type TicketStatus = 'pending' | 'in_progress' | 'resolved';

export type RecognitionSource = 'url_code' | 'local_storage' | 'manual';

export type SymptomPreset =
  | '내PC지키미 비번 초기화'
  | '인터넷·네트워크 안 됨'
  | 'PC 전원·부팅 불량'
  | '프린터·인쇄 오류'
  | '모니터·화면 출력 이상'
  | '한글·오피스·나이스 오류'
  | '속도 저하·멈춤'
  | '소리·마이크·화상 이상'
  | '기타 장비·주변기기';

export type SymptomIconKey =
  | 'wifi'
  | 'power'
  | 'printer'
  | 'monitor'
  | 'file'
  | 'cpu'
  | 'volume'
  | 'keyboard'
  | 'shield'
  | 'message'
  | 'wrench'
  | 'help';

export type SymptomColorKey =
  | 'blue'
  | 'red'
  | 'purple'
  | 'cyan'
  | 'amber'
  | 'yellow'
  | 'pink'
  | 'emerald'
  | 'indigo'
  | 'slate';

export interface SymptomItem {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  icon: SymptomIconKey;
  color: SymptomColorKey;
  active: 'Y' | 'N';
}

export interface SaveSymptomInput {
  id?: string;
  order: number;
  title: string;
  subtitle: string;
  icon: SymptomIconKey;
  color: SymptomColorKey;
  active: 'Y' | 'N';
}

export interface VacationSettings {
  active: boolean;
  title: string;
  message: string;
}

export const DEFAULT_VACATION_SETTINGS: VacationSettings = {
  active: false,
  title: '담당자 부재중(연가) 안내',
  message:
    '현재 담당자 휴가로 인해 복귀 후 접수 순서대로 방문 예정입니다. 급한 용무 외 개인 연락은 자제 부탁드리며, 요청을 남겨주시면 복귀 즉시 처리해 드리겠습니다.',
};

export interface RepairTicket {
  id: string;
  createdAt: string;
  teacherCode?: string;
  teacherName: string;
  department: string;
  symptom: string;
  status: TicketStatus;
  adminNote: string;
}

export interface CreateTicketInput {
  teacherCode: string;
  teacherName: string;
  department: string;
  symptom: string;
}

export interface AuditLogEntry {
  timestamp: string;
  actor: string;
  event: string;
  detail: string;
}

export interface AppendAuditLogInput {
  timestamp?: string;
  actor: string;
  event: string;
  detail: string;
}

export const DEFAULT_SYMPTOMS: SymptomItem[] = [
  {
    id: 'sym_shield',
    order: 1,
    title: '내PC지키미 비번 초기화',
    subtitle: '개인정보보안 비밀번호 초기화',
    icon: 'shield',
    color: 'indigo',
    active: 'Y',
  },
  {
    id: 'sym_1',
    order: 2,
    title: '인터넷·네트워크 안 됨',
    subtitle: '인터넷 끊김 · 접속 불가',
    icon: 'wifi',
    color: 'blue',
    active: 'Y',
  },
  {
    id: 'sym_2',
    order: 3,
    title: 'PC 전원·부팅 불량',
    subtitle: '켜지지 않음 · 블루스크린',
    icon: 'power',
    color: 'red',
    active: 'Y',
  },
  {
    id: 'sym_3',
    order: 4,
    title: '프린터·인쇄 오류',
    subtitle: '인쇄 대기 · 용지 · 스캔',
    icon: 'printer',
    color: 'purple',
    active: 'Y',
  },
  {
    id: 'sym_4',
    order: 5,
    title: '모니터·화면 출력 이상',
    subtitle: '화면 안 나옴 · 프로젝터',
    icon: 'monitor',
    color: 'cyan',
    active: 'Y',
  },
  {
    id: 'sym_5',
    order: 6,
    title: '한글·오피스·나이스 오류',
    subtitle: '프로그램 실행 · 인증서',
    icon: 'file',
    color: 'amber',
    active: 'Y',
  },
  {
    id: 'sym_6',
    order: 7,
    title: '속도 저하·멈춤',
    subtitle: '버벅임 · 팝업 · 프리징',
    icon: 'cpu',
    color: 'yellow',
    active: 'Y',
  },
  {
    id: 'sym_7',
    order: 8,
    title: '소리·마이크·화상 이상',
    subtitle: '스피커 · 마이크 · 웹캠',
    icon: 'volume',
    color: 'pink',
    active: 'Y',
  },
  {
    id: 'sym_8',
    order: 9,
    title: '기타 장비·주변기기',
    subtitle: '키보드 · 마우스 · 전자칠판',
    icon: 'keyboard',
    color: 'emerald',
    active: 'Y',
  },
];

export const SYMPTOM_CHIPS: {
  label: SymptomPreset;
  shortHint: string;
}[] = [
  { label: '인터넷·네트워크 안 됨', shortHint: '인터넷 끊김 · 접속 불가' },
  { label: 'PC 전원·부팅 불량', shortHint: '켜지지 않음 · 블루스크린' },
  { label: '프린터·인쇄 오류', shortHint: '인쇄 대기 · 용지 · 스캔' },
  { label: '모니터·화면 출력 이상', shortHint: '화면 안 나옴 · 프로젝터' },
  { label: '한글·오피스·나이스 오류', shortHint: '프로그램 실행 · 인증서' },
  { label: '속도 저하·멈춤', shortHint: '버벅임 · 팝업 · 프리징' },
  { label: '소리·마이크·화상 이상', shortHint: '스피커 · 마이크 · 웹캠' },
  { label: '기타 장비·주변기기', shortHint: '키보드 · 마우스 · 전자칠판' },
];

export const ADMIN_QUICK_MEMOS: string[] = [
  '잠시 후 방문',
  '쉬는 시간 방문',
  '오후 방문 예정',
  '원격 확인 중',
];

export const STATUS_META: Record<
  TicketStatus,
  {
    label: string;
    sheetLabel: string;
    textClass: string;
    surfaceClass: string;
  }
> = {
  pending: {
    label: '대기',
    sheetLabel: '대기',
    textClass: 'text-amber-700',
    surfaceClass: 'bg-amber-50 border-amber-200 text-amber-800',
  },
  in_progress: {
    label: '방문예정 · 처리중',
    sheetLabel: '방문예정/처리중',
    textClass: 'text-[#0F2342]',
    surfaceClass: 'bg-[#FAF3DF] border-[#E3CC8B] text-[#0F2342]',
  },
  resolved: {
    label: '완료',
    sheetLabel: '완료',
    textClass: 'text-emerald-700',
    surfaceClass: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  },
};

export function parseTicketStatus(raw: unknown): TicketStatus {
  const value = String(raw || '').trim().toLowerCase();
  if (
    value === 'resolved' ||
    value === '완료' ||
    value === '처리완료' ||
    value === 'done'
  ) {
    return 'resolved';
  }
  if (
    value === 'in_progress' ||
    value === '방문예정/처리중' ||
    value === '방문예정' ||
    value === '처리중' ||
    value === '접수'
  ) {
    return 'in_progress';
  }
  return 'pending';
}
