import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  Send,
  UserRoundCheck,
} from 'lucide-react';
import { TeacherInfo } from '../data/teacherMap';
import {
  CreateTicketInput,
  ISSUE_CATEGORIES,
  IssueCategory,
  NetworkType,
  RecognitionSource,
  RepairTicket,
  STATUS_META,
  TicketUrgency,
} from '../types/ticket';
import { formatKoreanDateTime } from '../services/gasApi';
import {
  buildPersonalUrl,
  downloadWindowsShortcut,
  recognitionSourceLabel,
} from '../utils/teacherRecognition';
import { TeacherSelector } from './TeacherSelector';

interface TeacherReportViewProps {
  teachers: TeacherInfo[];
  teacher: TeacherInfo | null;
  recognitionSource: RecognitionSource | null;
  onSelectTeacher: (teacher: TeacherInfo) => void;
  tickets: RepairTicket[];
  loading: boolean;
  onRefresh: () => void;
  onSubmitTicket: (input: CreateTicketInput) => Promise<{
    ticket: RepairTicket;
    warning?: string;
  }>;
}

const QUICK_PHRASES = [
  '재부팅 후에도 동일 증상입니다',
  'LAN·전원 케이블 연결 확인 완료',
  '수업 시간 전 긴급 점검 부탁드립니다',
  '원격 지원 접속 가능합니다',
];

export const TeacherReportView: React.FC<TeacherReportViewProps> = ({
  teachers,
  teacher,
  recognitionSource,
  onSelectTeacher,
  tickets,
  loading,
  onRefresh,
  onSubmitTicket,
}) => {
  const [changingTeacher, setChangingTeacher] = useState(false);
  const [category, setCategory] = useState<IssueCategory>('인터넷·네트워크');
  const [urgency, setUrgency] = useState<TicketUrgency>('normal');
  const [networkType, setNetworkType] = useState<NetworkType>('wired');
  const [description, setDescription] = useState('');
  const [visitNote, setVisitNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<{
    id: string;
    warning?: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const myTickets = useMemo(() => {
    if (!teacher) return [];
    return tickets.filter((t) => t.teacherCode === teacher.code);
  }, [tickets, teacher]);

  const handleCopy = async (text: string, key: string) => {
    if (!text || text === '미등록') return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleAppendPhrase = (phrase: string) => {
    setDescription((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return phrase;
      if (trimmed.includes(phrase)) return prev;
      return `${trimmed}\n${phrase}`;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher || submitting) return;

    setSubmitting(true);
    setSubmittedNotice(null);
    try {
      const result = await onSubmitTicket({
        teacherCode: teacher.code,
        teacherName: teacher.name,
        department: teacher.department,
        wiredIp: teacher.wiredIp,
        wirelessIp: teacher.wirelessIp,
        networkType,
        category,
        urgency,
        description: description.trim() || `${category} 점검 요청`,
        visitNote: visitNote.trim(),
      });
      setSubmittedNotice({
        id: result.ticket.id,
        warning: result.warning,
      });
      setDescription('');
      setVisitNote('');
      setUrgency('normal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTeacherPicked = (picked: TeacherInfo) => {
    onSelectTeacher(picked);
    setChangingTeacher(false);
    setSubmittedNotice(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* Page Intro */}
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#B88A1E]">
            상일미디어고등학교 교육정보부 PC 지원
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F2342] text-balance">
            교원 PC 고장 즉시 신고
          </h1>
        </div>
        <p className="text-xs text-slate-500">
          별도 로그인 없이 교원 정보와 유·무선 IP가 자동 매핑되어 접수됩니다.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Main Column: Identity + Report Form */}
        <div className="space-y-6 lg:col-span-7">
          {!teacher || changingTeacher ? (
            <TeacherSelector
              teachers={teachers}
              selectedCode={teacher?.code}
              onSelect={handleTeacherPicked}
              onCancel={teacher ? () => setChangingTeacher(false) : undefined}
              title={
                teacher
                  ? '신고할 교원 변경'
                  : '최초 1회 교원 선택 (선택 후 자동 기억)'
              }
            />
          ) : (
            <section
              aria-label="자동 인식된 교원 정보"
              className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <UserRoundCheck className="h-3.5 w-3.5 text-[#B88A1E]" aria-hidden="true" />
                    <span>{recognitionSourceLabel(recognitionSource)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{teacher.code}</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline gap-2.5">
                    <h2 className="text-xl font-bold text-[#0F2342]">{teacher.name}</h2>
                    <span className="text-sm font-medium text-slate-600">
                      {teacher.department}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(buildPersonalUrl(teacher.code), 'personal_url')
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    title="이 URL로 접속하면 항상 자동 인식됩니다"
                  >
                    {copiedKey === 'personal_url' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        링크 복사됨
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-400" />
                        내 전용 링크
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadWindowsShortcut(teacher)}
                    className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    title="Windows 바탕화면 바로가기(.url) 저장"
                  >
                    <Download className="h-3.5 w-3.5 text-slate-400" />
                    바탕화면 아이콘
                  </button>
                  <button
                    type="button"
                    onClick={() => setChangingTeacher(true)}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0F2342] hover:bg-slate-100 whitespace-nowrap"
                  >
                    교원 변경
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
                  <div>
                    <div className="text-xs text-slate-500">유선 LAN IP</div>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {teacher.wiredIp}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(teacher.wiredIp, 'wired')}
                    className="rounded p-1.5 text-slate-400 hover:bg-white hover:text-[#0F2342]"
                    aria-label="유선 IP 복사"
                  >
                    {copiedKey === 'wired' ? (
                      <Check className="h-4 w-4 text-emerald-700" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
                  <div>
                    <div className="text-xs text-slate-500">무선 Wi-Fi IP</div>
                    <div
                      className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                        teacher.wirelessIp === '미등록'
                          ? 'text-slate-400'
                          : 'text-slate-900'
                      }`}
                    >
                      {teacher.wirelessIp}
                    </div>
                  </div>
                  {teacher.wirelessIp !== '미등록' && (
                    <button
                      type="button"
                      onClick={() => handleCopy(teacher.wirelessIp, 'wireless')}
                      className="rounded p-1.5 text-slate-400 hover:bg-white hover:text-[#0F2342]"
                      aria-label="무선 IP 복사"
                    >
                      {copiedKey === 'wireless' ? (
                        <Check className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Report Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-6"
          >
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base font-bold text-[#0F2342]">고장 내용 작성</h2>
              <p className="mt-1 text-xs text-slate-500">
                증상 유형을 선택하고 간단한 내용을 적어주시면 교육정보부 관제 화면에 즉시 표시됩니다.
              </p>
            </div>

            {submittedNotice && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      고장 신고가 정상 접수되었습니다 · 접수번호{' '}
                      <span className="font-mono tabular-nums">{submittedNotice.id}</span>
                    </p>
                    <p className="text-xs text-emerald-800">
                      우측 내 신고 현황에서 접수 및 조치 완료 상태를 실시간으로 확인할 수 있습니다.
                    </p>
                    {submittedNotice.warning && (
                      <p className="text-xs text-amber-800">{submittedNotice.warning}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Category Grid */}
            <div>
              <span className="block text-sm font-semibold text-slate-800">
                01. 고장 유형 선택
              </span>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {ISSUE_CATEGORIES.map((item) => {
                  const active = category === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setCategory(item.value)}
                      className={`rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2342] ${
                        active
                          ? 'border-[#0F2342] bg-[#0F2342] text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold leading-snug">{item.value}</div>
                      <div
                        className={`mt-1 text-[11px] leading-snug ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {item.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Network & Urgency Row */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <span className="block text-sm font-semibold text-slate-800">
                  02. 사용 중인 회선
                </span>
                <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
                  {(
                    [
                      { value: 'wired', label: '유선 LAN' },
                      { value: 'wireless', label: '무선 Wi-Fi' },
                      { value: 'both', label: '모두/모름' },
                    ] as { value: NetworkType; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setNetworkType(opt.value)}
                      className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        networkType === opt.value
                          ? 'bg-white text-[#0F2342] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800">
                  03. 긴급도
                </span>
                <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setUrgency('normal')}
                    className={`rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      urgency === 'normal'
                        ? 'bg-white text-[#0F2342] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    일반 점검
                  </button>
                  <button
                    type="button"
                    onClick={() => setUrgency('urgent')}
                    className={`inline-flex items-center justify-center gap-1 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      urgency === 'urgent'
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-red-700'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    긴급 (수업 지장)
                  </button>
                </div>
              </div>
            </div>

            {/* Symptom Description */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="symptom-description"
                  className="text-sm font-semibold text-slate-800"
                >
                  04. 상세 증상 (선택)
                </label>
                <span className="text-xs text-slate-400">
                  비워 두면 선택한 고장 유형으로 바로 접수됩니다
                </span>
              </div>
              <textarea
                id="symptom-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="예: 오전부터 인터넷 연결이 끊기고 프린터 출력이 대기 상태로 멈춰 있습니다."
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => handleAppendPhrase(phrase)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                  >
                    + {phrase}
                  </button>
                ))}
              </div>
            </div>

            {/* Visit Time / Location Note */}
            <div>
              <label
                htmlFor="visit-note"
                className="block text-sm font-semibold text-slate-800"
              >
                05. 방문 가능 시간 또는 위치 메모 (선택)
              </label>
              <input
                id="visit-note"
                type="text"
                value={visitNote}
                onChange={(e) => setVisitNote(e.target.value)}
                placeholder="예: 3교시 공강(10:50~11:40) / 본관 2층 교무실 창가 자리"
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
              />
            </div>

            {/* Primary Submit CTA */}
            <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                {teacher ? (
                  <>
                    신고자:{' '}
                    <strong className="font-semibold text-slate-800">
                      {teacher.name} ({teacher.department})
                    </strong>{' '}
                    · 유선 <span className="font-mono tabular-nums">{teacher.wiredIp}</span>
                  </>
                ) : (
                  <span className="text-amber-700 font-medium">
                    상단에서 먼저 교원을 선택해 주세요.
                  </span>
                )}
              </p>
              <button
                type="submit"
                disabled={!teacher || submitting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F2342] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#17335E] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B27]"
              >
                <Send className="h-4 w-4 text-[#E8C96B]" />
                {submitting ? '신고 접수 중...' : '고장 신고 즉시 접수'}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: My Recent Tickets + Quick Self-Check */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#0F2342]">
                  {teacher ? `${teacher.name} 선생님 신고 현황` : '내 신고 현황'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {teacher
                    ? `최근 접수 ${myTickets.length}건`
                    : '교원을 선택하면 접수 내역이 표시됩니다'}
                </p>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0F2342] disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                새로고침
              </button>
            </div>

            {!teacher ? (
              <div className="py-10 text-center text-sm text-slate-500">
                좌측에서 교원을 선택하면 이전 고장 신고 및 조치 결과를 바로 확인할 수 있습니다.
              </div>
            ) : loading && myTickets.length === 0 ? (
              <div className="mt-4 space-y-3">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-20 animate-pulse rounded-lg bg-slate-100"
                  />
                ))}
              </div>
            ) : myTickets.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  접수된 고장 신고 내역이 없습니다.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  좌측 양식에서 증상을 선택해 신고하면 이곳에서 처리 현황을 확인할 수 있습니다.
                </p>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {myTickets.slice(0, 8).map((ticket) => {
                  const statusMeta = STATUS_META[ticket.status] || STATUS_META.pending;
                  return (
                    <li key={ticket.id} className="py-3.5 first:pt-1 last:pb-0">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-slate-500">
                          <span className="font-mono tabular-nums">{ticket.id}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatKoreanDateTime(ticket.createdAt)}
                          </span>
                        </div>
                        <span className={`font-semibold ${statusMeta.textClass}`}>
                          {statusMeta.label}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {ticket.category}
                        </span>
                        {ticket.urgency === 'urgent' && (
                          <span className="text-xs font-semibold text-red-600">
                            · 긴급
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {ticket.description}
                      </p>

                      {ticket.adminNote && (
                        <div className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">
                          <span className="font-semibold text-[#0F2342]">조치 안내: </span>
                          {ticket.adminNote}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-sm font-bold text-[#0F2342]">
              신고 전 30초 자가 점검
            </h2>
            <ol className="mt-3 space-y-3 text-xs leading-relaxed text-slate-600">
              <li className="flex gap-2.5">
                <span className="font-mono font-semibold text-[#B88A1E] tabular-nums">
                  01.
                </span>
                <span>
                  <strong className="font-semibold text-slate-800">전원·모니터 무응답</strong>
                  {' — '}책상 하단 멀티탭 스위치와 모니터 뒷면 전원·HDMI 케이블 체결 상태를 확인해 주세요.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono font-semibold text-[#B88A1E] tabular-nums">
                  02.
                </span>
                <span>
                  <strong className="font-semibold text-slate-800">인터넷 연결 끊김</strong>
                  {' — '}본체 뒷면 LAN선 램프 점등 여부를 확인하고, 유선 불량 시 무선 Wi-Fi 전환 가능 여부를 적어주세요.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-mono font-semibold text-[#B88A1E] tabular-nums">
                  03.
                </span>
                <span>
                  <strong className="font-semibold text-slate-800">일시적 프로그램 멈춤</strong>
                  {' — '}PC 완전 재부팅 후에도 동일 오류가 반복될 경우 즉시 접수해 주세요.
                </span>
              </li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
};
