import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  RefreshCw,
  Send,
  UserRoundCheck,
} from 'lucide-react';
import { TeacherInfo } from '../data/teacherMap';
import {
  ADMIN_QUICK_MEMOS,
  CreateTicketInput,
  RecognitionSource,
  RepairTicket,
  STATUS_META,
  SYMPTOM_CHIPS,
  SymptomPreset,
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
  const [selectedSymptom, setSelectedSymptom] = useState<SymptomPreset | null>(null);
  const [showDetailInput, setShowDetailInput] = useState(false);
  const [detailText, setDetailText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<{
    id: string;
    symptom: string;
    warning?: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const myTickets = useMemo(() => {
    if (!teacher) return [];
    return tickets.filter(
      (t) =>
        (t.teacherCode && t.teacherCode === teacher.code) ||
        (t.teacherName === teacher.name && t.department === teacher.department)
    );
  }, [tickets, teacher]);

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher || !selectedSymptom || submitting) return;

    const trimmedDetail = detailText.trim();
    const combinedSymptom = trimmedDetail
      ? `${selectedSymptom} (${trimmedDetail})`
      : selectedSymptom;

    setSubmitting(true);
    setSubmittedNotice(null);
    try {
      const result = await onSubmitTicket({
        teacherCode: teacher.code,
        teacherName: teacher.name,
        department: teacher.department,
        symptom: combinedSymptom,
      });
      setSubmittedNotice({
        id: result.ticket.id,
        symptom: combinedSymptom,
        warning: result.warning,
      });
      setSelectedSymptom(null);
      setDetailText('');
      setShowDetailInput(false);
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
      {/* Page Header */}
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#B88A1E]">
            상일미디어고등학교 교육정보부 PC 지원
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F2342] text-balance">
            2클릭 교원 PC 고장 신고
          </h1>
        </div>
        <p className="text-xs text-slate-500">
          증상을 선택하고 버튼만 누르면 바로 접수되며, 방문 예정 시간을 실시간으로 안내해 드립니다.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Main Column: Identity + 2-Click Report Form */}
        <div className="space-y-5 lg:col-span-7">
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
              className="rounded-xl border border-slate-200 bg-white px-5 py-4 sm:px-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <UserRoundCheck
                      className="h-3.5 w-3.5 text-[#B88A1E]"
                      aria-hidden="true"
                    />
                    <span>{recognitionSourceLabel(recognitionSource)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{teacher.code}</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <h2 className="text-xl font-bold text-[#0F2342]">
                      {teacher.name} 선생님
                    </h2>
                    <span className="text-sm font-semibold text-slate-600">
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
                    title="이 주소로 접속하면 항상 자동 인식됩니다"
                  >
                    {copiedKey === 'personal_url' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                        링크 복사됨
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-slate-400" />
                        전용 링크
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
            </section>
          )}

          {/* 2-Click Report Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
          >
            <div>
              <h2 className="text-base font-bold text-[#0F2342]">
                어떤 문제가 발생했나요?
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                아래 증상 중 하나를 선택한 뒤 바로 고장 신고하기 버튼을 눌러 주세요.
              </p>
            </div>

            {submittedNotice && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50/75 p-4 text-sm text-emerald-950"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      신고가 바로 접수되었습니다 ·{' '}
                      <span className="font-mono tabular-nums">
                        {submittedNotice.id}
                      </span>
                    </p>
                    <p className="text-xs text-emerald-800">
                      증상: {submittedNotice.symptom} — 담당자가 방문 예정 시간을 등록하면 우측 상태 카드에 표시됩니다.
                    </p>
                    {submittedNotice.warning && (
                      <p className="text-xs text-amber-800">
                        {submittedNotice.warning}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Step 1: 1-Click Symptom Chips */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SYMPTOM_CHIPS.map((chip) => {
                const active = selectedSymptom === chip.label;
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setSelectedSymptom(chip.label)}
                    className={`flex flex-col rounded-xl border px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2342] ${
                      active
                        ? 'border-[#0F2342] bg-[#0F2342] text-white'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-sm font-bold leading-snug">
                      {chip.label}
                    </span>
                    <span
                      className={`mt-1 text-xs ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {chip.shortHint}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Optional Collapsed Detail Section */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowDetailInput((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0F2342]"
              >
                {showDetailInput ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                상세 내용 · 공강 시간 메모 추가 (선택)
              </button>

              {showDetailInput && (
                <div className="mt-2.5">
                  <input
                    type="text"
                    value={detailText}
                    onChange={(e) => setDetailText(e.target.value)}
                    placeholder="예: 3교시 공강입니다 / 수업 중이라 쉬는 시간에 부탁드립니다"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
                  />
                </div>
              )}
            </div>

            {/* Step 2: Single Primary Submit Button */}
            <button
              type="submit"
              disabled={!teacher || !selectedSymptom || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2342] px-6 py-4 text-base font-bold text-white transition-colors hover:bg-[#17335E] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B27]"
            >
              <Send className="h-4 w-4 text-[#E8C96B]" />
              {submitting
                ? '신고 접수 중...'
                : !teacher
                ? '먼저 교원을 선택해 주세요'
                : !selectedSymptom
                ? '위에서 증상을 선택해 주세요'
                : '바로 고장 신고하기'}
            </button>
          </form>
        </div>

        {/* Right Column: Prominent Live Status & Visit Schedule Cards */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#0F2342]">
                  {teacher ? `${teacher.name} 선생님 신고 현황` : '내 신고 현황'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  별도 전화 문의 없이 방문 예정 시간을 여기서 확인하세요
                </p>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-[#0F2342] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                />
                새로고침
              </button>
            </div>

            {!teacher ? (
              <div className="py-10 text-center text-sm text-slate-500">
                좌측에서 교원을 선택하면 실시간 처리 상태와 방문 예정 안내를 바로 확인할 수 있습니다.
              </div>
            ) : loading && myTickets.length === 0 ? (
              <div className="mt-4 space-y-3">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-24 animate-pulse rounded-lg bg-slate-100"
                  />
                ))}
              </div>
            ) : myTickets.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  진행 중인 고장 신고가 없습니다.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  좌측에서 증상을 선택해 신고하시면 담당자의 방문 일정이 이곳에 실시간으로 표시됩니다.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3.5">
                {myTickets.slice(0, 6).map((ticket) => {
                  const statusMeta = STATUS_META[ticket.status];
                  const trimmedMemo = ticket.adminNote.trim();
                  const isLegacyVisitMemo =
                    ADMIN_QUICK_MEMOS.includes(trimmedMemo) ||
                    trimmedMemo === '방문 일정 확인 후 안내 예정';
                  const resolvedDisplayMemo =
                    trimmedMemo && !isLegacyVisitMemo
                      ? trimmedMemo
                      : '조치가 완료되었습니다.';

                  return (
                    <article
                      key={ticket.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold ${statusMeta.textClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          {formatKoreanDateTime(ticket.createdAt)} · {ticket.id}
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-bold text-slate-900">
                        {ticket.symptom}
                      </h3>

                      {ticket.status === 'resolved' ? (
                        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>조치 완료 안내</span>
                          </div>
                          <p className="mt-1 text-sm font-bold text-emerald-950">
                            {resolvedDisplayMemo}
                          </p>
                        </div>
                      ) : trimmedMemo ? (
                        <div className="mt-3 rounded-lg border border-[#E3CC8B] bg-[#FAF3DF] px-3.5 py-3">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#8E6914]">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>교육정보부 방문 안내</span>
                          </div>
                          <p className="mt-1 text-sm font-bold text-[#0F2342]">
                            {trimmedMemo}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-2.5 text-xs text-slate-500">
                          담당자 확인 중입니다 · 방문 일정이 등록되면 이곳에 크게 표시됩니다.
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
