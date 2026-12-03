import React, { useMemo, useState } from 'react';
import {
  CalendarOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  RefreshCw,
  Send,
  UserRoundCheck,
} from 'lucide-react';
import { TeacherInfo } from '../data/teacherMap';
import {
  ADMIN_QUICK_MEMOS,
  CreateTicketInput,
  DEFAULT_SYMPTOMS,
  RecognitionSource,
  RepairTicket,
  STATUS_META,
  SymptomItem,
  VacationSettings,
} from '../types/ticket';
import { formatKoreanDateTime } from '../services/gasApi';
import {
  getSymptomBadgeClass,
  getSymptomIconComponent,
} from '../utils/symptomAppearance';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { InstallGuideModal } from './InstallGuideModal';
import { TeacherSelector } from './TeacherSelector';

interface TeacherReportViewProps {
  teachers: TeacherInfo[];
  teacher: TeacherInfo | null;
  recognitionSource: RecognitionSource | null;
  onSelectTeacher: (teacher: TeacherInfo) => void;
  symptoms: SymptomItem[];
  vacation: VacationSettings;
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
  onSelectTeacher,
  symptoms,
  vacation,
  tickets,
  loading,
  onRefresh,
  onSubmitTicket,
}) => {
  const [changingTeacher, setChangingTeacher] = useState(false);
  const [draftTeacher, setDraftTeacher] = useState<TeacherInfo | null>(null);
  const [selectedSymptom, setSelectedSymptom] = useState<string | null>(null);
  const [showDetailInput, setShowDetailInput] = useState(true);
  const [detailText, setDetailText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<{
    id: string;
    symptom: string;
    isVacation?: boolean;
    warning?: string;
  } | null>(null);

  const visibleSymptoms = useMemo(() => {
    const source = symptoms.length > 0 ? symptoms : DEFAULT_SYMPTOMS;
    return [...source]
      .filter((item) => item.active === 'Y')
      .sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order;
        return a.id.localeCompare(b.id);
      });
  }, [symptoms]);

  const { isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [installGuideMode, setInstallGuideMode] = useState<
    'ios' | 'desktop' | 'installed' | null
  >(null);

  const myTickets = useMemo(() => {
    if (!teacher) return [];
    return tickets.filter(
      (t) =>
        (t.teacherCode && t.teacherCode === teacher.code) ||
        (t.teacherName === teacher.name && t.department === teacher.department)
    );
  }, [tickets, teacher]);

  const handleInstallClick = async () => {
    if (isIOS) {
      setInstallGuideMode(isInstalled ? 'installed' : 'ios');
      return;
    }

    if (isInstalled) {
      setInstallGuideMode('installed');
      return;
    }

    const result = await promptInstall();
    if (result === 'unavailable') {
      setInstallGuideMode('desktop');
    }
  };

  const effectiveTeacher = changingTeacher
    ? draftTeacher || teacher
    : teacher || draftTeacher;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeTeacher = effectiveTeacher;
    if (!activeTeacher || !selectedSymptom || submitting) return;

    // If the user typed a name directly without clicking the dropdown, confirm & remember it now
    if (!teacher || (changingTeacher && draftTeacher)) {
      onSelectTeacher(activeTeacher);
      setChangingTeacher(false);
      setDraftTeacher(null);
    }

    const trimmedDetail = detailText.trim();
    const combinedSymptom = trimmedDetail
      ? `${selectedSymptom} (${trimmedDetail})`
      : selectedSymptom;

    setSubmitting(true);
    setSubmittedNotice(null);
    try {
      const result = await onSubmitTicket({
        teacherCode: activeTeacher.code,
        teacherName: activeTeacher.name,
        department: activeTeacher.department,
        symptom: combinedSymptom,
      });
      setSubmittedNotice({
        id: result.ticket.id,
        symptom: combinedSymptom,
        isVacation: vacation.active,
        warning: result.warning,
      });
      setSelectedSymptom(null);
      setDetailText('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTeacherPicked = (picked: TeacherInfo) => {
    onSelectTeacher(picked);
    setChangingTeacher(false);
    setDraftTeacher(null);
    setSubmittedNotice(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Main Column: Identity + 2-Click Report Form */}
        <div className="space-y-5 lg:col-span-7">
          {!teacher || changingTeacher ? (
            <TeacherSelector
              teachers={teachers}
              selectedCode={teacher?.code}
              onSelect={handleTeacherPicked}
              onDraftChange={setDraftTeacher}
              onCancel={
                teacher
                  ? () => {
                      setChangingTeacher(false);
                      setDraftTeacher(null);
                    }
                  : undefined
              }
              title={
                teacher
                  ? '점검 요청할 교원 변경'
                  : '최초 1회 교원 선택 (선택 후 자동 기억)'
              }
            />
          ) : (
            <section
              aria-label="자동 인식된 교원 정보"
              className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-6"
            >
              <div className="flex items-center justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF3DF] border border-[#E3CC8B] px-2 py-0.5 text-[11px] font-bold text-[#A67C1B]">
                      <UserRoundCheck
                        className="h-3 w-3 shrink-0 text-[#A67C1B]"
                        aria-hidden="true"
                      />
                      자동 기억
                    </span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {teacher.code.startsWith('custom_') ? '직접 등록' : teacher.code}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h2 className="text-lg sm:text-xl font-bold text-[#0F2342] whitespace-nowrap">
                      {teacher.name} 선생님
                    </h2>
                    <span className="text-xs sm:text-sm font-semibold text-slate-600 truncate">
                      {teacher.department}
                    </span>
                  </div>
                </div>

                <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleInstallClick()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#0F294A]/25 bg-[#FAF3DF]/70 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-[#FAF3DF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F294A]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#A67C1B]" />
                    앱 설치
                  </button>
                  <button
                    type="button"
                    onClick={() => setChangingTeacher(true)}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#0F294A] transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F294A]"
                  >
                    교원 변경
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Warm Amber/Gold Vacation Auto-Notice Banner */}
          {vacation.active && (
            <section
              role="status"
              aria-label="담당자 부재중 안내"
              className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-4 sm:px-5 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"
                  aria-hidden="true"
                >
                  <CalendarOff className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm sm:text-base font-bold text-amber-950 leading-snug">
                    {vacation.title}
                  </h2>
                  <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-amber-900 whitespace-pre-line">
                    {vacation.message}
                  </p>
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
                아래 증상 중 하나를 선택한 뒤 바로 점검 요청하기 버튼을 눌러 주세요.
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
                    {submittedNotice.isVacation ? (
                      <p className="font-semibold leading-snug">
                        점검 요청이 정상 접수되었습니다. 현재 담당자 부재중으로 복귀 후 순차 방문 예정입니다.{' '}
                        <span className="font-mono text-xs tabular-nums text-emerald-800">
                          ({submittedNotice.id})
                        </span>
                      </p>
                    ) : (
                      <p className="font-semibold">
                        점검 요청이 접수되었습니다 ·{' '}
                        <span className="font-mono tabular-nums">
                          {submittedNotice.id}
                        </span>
                      </p>
                    )}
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
              {visibleSymptoms.map((item) => {
                const active = selectedSymptom === item.title;
                const IconComponent = getSymptomIconComponent(item.icon);
                const badgeClass = getSymptomBadgeClass(item.color);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedSymptom(item.title)}
                    className={`flex items-center gap-3.5 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F294A] ${
                      active
                        ? 'border-[#0F294A] ring-2 ring-[#0F294A]/20 bg-slate-50 text-slate-900 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        active ? 'bg-[#0F294A] text-white' : badgeClass
                      }`}
                    >
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold leading-snug">
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div
                          className={`mt-0.5 text-xs ${
                            active
                              ? 'text-slate-600 font-medium'
                              : 'text-slate-500'
                          }`}
                        >
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Optional Collapsed Detail Section */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowDetailInput((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0F294A]"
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
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/15"
                  />
                </div>
              )}
            </div>

            {/* Step 2: Single Primary Submit Button */}
            <button
              type="submit"
              disabled={!effectiveTeacher || !selectedSymptom || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F294A] px-6 py-4 text-base font-bold text-white transition-colors hover:bg-[#1a3d6b] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B27]"
            >
              <Send className="h-4 w-4 text-[#E8C96B]" />
              {submitting
                ? '점검 요청 접수 중...'
                : !effectiveTeacher
                ? '먼저 교원 성함을 입력해 주세요'
                : !selectedSymptom
                ? '위에서 증상을 선택해 주세요'
                : '점검 요청하기'}
            </button>
          </form>
        </div>

        {/* Right Column: Prominent Live Status & Visit Schedule Cards */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#0F2342]">
                  {teacher ? `${teacher.name} 선생님 점검 요청 현황` : '내 점검 요청 현황'}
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
                  진행 중인 점검 요청이 없습니다.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  좌측에서 증상을 선택해 점검을 요청하시면 담당자의 방문 일정이 이곳에 실시간으로 표시됩니다.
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

      <InstallGuideModal
        isOpen={installGuideMode !== null}
        mode={installGuideMode || 'desktop'}
        onClose={() => setInstallGuideMode(null)}
      />
    </div>
  );
};
