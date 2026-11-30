export type TicketStatus = 'pending' | 'in_progress' | 'resolved';

export type TicketUrgency = 'normal' | 'urgent';

export type NetworkType = 'wired' | 'wireless' | 'both';

export type IssueCategory =
  | '인터넷·네트워크'
  | 'PC 전원·부팅'
  | '프린터·복합기'
  | '모니터·화면출력'
  | '소프트웨어·오피스'
  | '속도 저하·바이러스'
  | '음향·화상장비'
  | '기타 장비';

export type RecognitionSource = 'url_code' | 'url_ip' | 'local_storage' | 'manual';

export interface RepairTicket {
  id: string;
  teacherCode: string;
  teacherName: string;
  department: string;
  wiredIp: string;
  wirelessIp: string;
  networkType: NetworkType;
  category: IssueCategory;
  urgency: TicketUrgency;
  description: string;
  visitNote: string;
  status: TicketStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
}

export interface CreateTicketInput {
  teacherCode: string;
  teacherName: string;
  department: string;
  wiredIp: string;
  wirelessIp: string;
  networkType: NetworkType;
  category: IssueCategory;
  urgency: TicketUrgency;
  description: string;
  visitNote: string;
}

export const ISSUE_CATEGORIES: {
  value: IssueCategory;
  hint: string;
}[] = [
  { value: '인터넷·네트워크', hint: '유선·무선 끊김, 사이트 접속 불가' },
  { value: 'PC 전원·부팅', hint: '전원 안 켜짐, 블루스크린, 재부팅 반복' },
  { value: '프린터·복합기', hint: '인쇄 안 됨, 스캔 오류, 용지 걸림' },
  { value: '모니터·화면출력', hint: '화면 안 나옴, 듀얼 모니터·프로젝터' },
  { value: '소프트웨어·오피스', hint: '한글·엑셀 오류, 나이스·K-에듀파인' },
  { value: '속도 저하·바이러스', hint: '심한 버벅임, 광고 팝업, 악성코드 의심' },
  { value: '음향·화상장비', hint: '스피커 소리 없음, 마이크·웹캠 불량' },
  { value: '기타 장비', hint: '키보드·마우스·USB 포트·전자칠판' },
];

export const STATUS_META: Record<
  TicketStatus,
  { label: string; textClass: string; dotClass: string }
> = {
  pending: {
    label: '접수대기',
    textClass: 'text-amber-700',
    dotClass: 'bg-amber-600',
  },
  in_progress: {
    label: '처리중',
    textClass: 'text-[#17335E]',
    dotClass: 'bg-[#17335E]',
  },
  resolved: {
    label: '처리완료',
    textClass: 'text-emerald-700',
    dotClass: 'bg-emerald-600',
  },
};
