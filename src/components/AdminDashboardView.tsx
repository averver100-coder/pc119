import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Lock,
  RefreshCw,
  Search,
  Settings,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { TeacherInfo } from '../data/teacherMap';
import {
  exportTicketsToCsv,
  formatKoreanDateTime,
  getGasWebAppUrl,
  verifyAdminPin,
} from '../services/gasApi';
import {
  ADMIN_QUICK_MEMOS,
  RepairTicket,
  STATUS_META,
  TicketStatus,
} from '../types/ticket';
import {
  buildPersonalUrl,
  downloadWindowsShortcut,
  filterTeachers,
  getDepartmentsFromList,
} from '../utils/teacherRecognition';

interface AdminDashboardViewProps {
  teachers: TeacherInfo[];
  teacherSource: 'gas' | 'cache' | 'static';
  syncingTeachers: boolean;
  onSyncTeachers: () => Promise<{ ok: boolean; count: number; message: string }>;
  tickets: RepairTicket[];
  loading: boolean;
  apiMode: 'gas' | 'local';
  apiError?: string;
  onRefresh: () => void;
  onUpdateTicket: (
    id: string,
    status: TicketStatus,
    adminNote: string
  ) => Promise<void>;
  onDeleteTicket: (id: string) => Promise<void>;
  onOpenGasSettings: () => void;
}

const ADMIN_SESSION_KEY = 'pc119_admin_unlocked_v1';

type AdminTab = 'tickets' | 'directory';
type StatusFilter = 'all' | TicketStatus;

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  teachers,
  teacherSource,
  syncingTeachers,
  onSyncTeachers,
  tickets,
  loading,
  apiMode,
  apiError,
  onRefresh,
  onUpdateTicket,
  onDeleteTicket,
  onOpenGasSettings,
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('tickets');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Teacher directory state
  const [dirQuery, setDirQuery] = useState('');
  const [dirDept, setDirDept] = useState('전체');

  const counts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let resolved = 0;
    for (const t of tickets) {
      if (t.status === 'pending') pending++;
      else if (t.status === 'in_progress') inProgress++;
      else if (t.status === 'resolved') resolved++;
    }
    return { total: tickets.length, pending, inProgress, resolved };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.teacherName.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.symptom.toLowerCase().includes(q) ||
        t.adminNote.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, searchQuery]);

  const departments = useMemo(
    () => getDepartmentsFromList(teachers),
    [teachers]
  );

  const filteredDirectory = useMemo(
    () => filterTeachers(dirQuery, dirDept, teachers),
    [dirQuery, dirDept, teachers]
  );

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || verifyingPin) return;

    setVerifyingPin(true);
    setPinError('');
    try {
      const result = await verifyAdminPin(pinInput);
      if (result.valid) {
        setUnlocked(true);
        setPinError('');
        try {
          sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
        } catch {
          // Ignore
        }
      } else {
        setPinError('PIN 번호가 일치하지 않습니다.');
      }
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleLock = () => {
    setUnlocked(false);
    setPinInput('');
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore
    }
  };

  const handleCopy = async (value: string, key: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore
    }
  };

  const handleStatusUpdate = async (
    ticket: RepairTicket,
    nextStatus: TicketStatus,
    customNote?: string
  ) => {
    setSavingId(ticket.id);
    const noteToSave =
      customNote !== undefined
        ? customNote
        : noteDrafts[ticket.id] !== undefined
        ? noteDrafts[ticket.id]
        : ticket.adminNote;

    setNoteDrafts((prev) => ({ ...prev, [ticket.id]: noteToSave }));

    try {
      await onUpdateTicket(ticket.id, nextStatus, noteToSave);
    } finally {
      setSavingId(null);
    }
  };

  const getCompletionNote = (ticket: RepairTicket, draft: string): string => {
    const trimmed = draft.trim();
    const isVisitPreset =
      ADMIN_QUICK_MEMOS.includes(trimmed) ||
      trimmed === '방문 일정 확인 후 안내 예정';
    const isUnchangedPreResolveNote =
      ticket.status !== 'resolved' && trimmed === ticket.adminNote.trim();

    if (!trimmed || isVisitPreset || isUnchangedPreResolveNote) {
      return '조치가 완료되었습니다.';
    }
    return trimmed;
  };

  const handleDeleteConfirmed = async (id: string) => {
    setSavingId(id);
    try {
      await onDeleteTicket(id);
      setConfirmDeleteId(null);
    } finally {
      setSavingId(null);
    }
  };

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2.5 text-[#0F2342]">
            <Lock className="h-5 w-5 text-[#B88A1E]" />
            <h1 className="text-lg font-bold">관리자 관제 인증</h1>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            교육정보부 담당자 전용 관제 화면입니다. PIN 번호를 입력해 입장하세요.
          </p>

          <form onSubmit={handleUnlock} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="admin-pin-gate"
                className="block text-xs font-semibold text-slate-700"
              >
                관리자 PIN
              </label>
              <input
                id="admin-pin-gate"
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="PIN 번호 입력"
                autoFocus
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono tracking-widest text-slate-900 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
              />
              {pinError && (
                <p className="mt-1.5 text-xs font-medium text-red-600">{pinError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={verifyingPin || !pinInput.trim()}
              className="w-full rounded-lg bg-[#0F2342] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#17335E] disabled:opacity-50"
            >
              {verifyingPin ? 'PIN 확인 중...' : '관제 화면 열기'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const gasConfigured = Boolean(getGasWebAppUrl());

  return (
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      {/* Top Admin Header Row */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#B88A1E]">
            교육정보부 실시간 관제
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F2342]">
            PC 고장 신고 · 방문 일정 관제
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>
              연동 모드:{' '}
              <strong className="font-semibold text-slate-700">
                {gasConfigured
                  ? 'Google Apps Script 웹앱'
                  : '로컬 브라우저 저장소 (GAS 미연결)'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              등록 교원 {teachers.length}명 (
              {teacherSource === 'gas'
                ? '시트 동기화'
                : teacherSource === 'cache'
                ? '시트 캐시'
                : '기본 내장'}
              )
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onSyncTeachers()}
            disabled={syncingTeachers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2342] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Users className="h-3.5 w-3.5 text-[#B88A1E]" />
            {syncingTeachers ? '명단 동기화 중...' : '교원명단 시트 동기화'}
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            새로고침
          </button>
          <button
            type="button"
            onClick={() => exportTicketsToCsv(filteredTickets)}
            disabled={filteredTickets.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            CSV 내보내기
          </button>
          <button
            type="button"
            onClick={onOpenGasSettings}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#17335E] whitespace-nowrap"
          >
            <Settings className="h-3.5 w-3.5 text-[#E8C96B]" />
            GAS API 설정
          </button>
          <button
            type="button"
            onClick={handleLock}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800 whitespace-nowrap"
            title="관리자 화면 잠금"
          >
            <Lock className="h-3.5 w-3.5" />
            잠금
          </button>
        </div>
      </div>

      {apiError && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
        >
          {apiError}
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <div className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white divide-x divide-y divide-slate-200 sm:grid-cols-4 sm:divide-y-0">
        {(
          [
            {
              key: 'all',
              label: '전체 신고',
              value: counts.total,
              accent: 'text-[#0F2342]',
            },
            {
              key: 'pending',
              label: '대기',
              value: counts.pending,
              accent: 'text-amber-700',
            },
            {
              key: 'in_progress',
              label: '방문예정 · 처리중',
              value: counts.inProgress,
              accent: 'text-[#17335E]',
            },
            {
              key: 'resolved',
              label: '완료',
              value: counts.resolved,
              accent: 'text-emerald-700',
            },
          ] as {
            key: StatusFilter;
            label: string;
            value: number;
            accent: string;
          }[]
        ).map((kpi) => {
          const isSelected = activeTab === 'tickets' && statusFilter === kpi.key;
          return (
            <button
              key={kpi.key}
              type="button"
              onClick={() => {
                setActiveTab('tickets');
                setStatusFilter(kpi.key);
              }}
              className={`px-5 py-4 text-left transition-colors hover:bg-slate-50 ${
                isSelected ? 'bg-slate-50/90' : 'bg-white'
              }`}
            >
              <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
              <div
                className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${kpi.accent}`}
              >
                {kpi.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Sub-view Tab Navigation */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className={`border-b-2 pb-1 text-sm font-bold transition-colors whitespace-nowrap ${
              activeTab === 'tickets'
                ? 'border-[#0F2342] text-[#0F2342]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            실시간 신고 관제 ({tickets.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('directory')}
            className={`border-b-2 pb-1 text-sm font-bold transition-colors whitespace-nowrap tabular-nums ${
              activeTab === 'directory'
                ? 'border-[#0F2342] text-[#0F2342]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            교원 {teachers.length}명 · 전용 링크 배포
          </button>
        </div>

        {activeTab === 'tickets' && apiMode === 'local' && (
          <button
            type="button"
            onClick={onOpenGasSettings}
            className="text-xs font-medium text-[#B88A1E] hover:underline"
          >
            Google 시트(GAS) 연동하기 →
          </button>
        )}
      </div>

      {/* TAB 1: Real-Time Tickets Control Cards */}
      {activeTab === 'tickets' && (
        <section className="space-y-4">
          {/* Filter & Search Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { value: 'all', label: '전체' },
                  { value: 'pending', label: '대기' },
                  { value: 'in_progress', label: '방문예정 · 처리중' },
                  { value: 'resolved', label: '완료' },
                ] as { value: StatusFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    statusFilter === tab.value
                      ? 'bg-white text-[#0F2342] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="교원명, 교무실, 증상, 방문메모 검색..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="검색어 지우기"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Spacious Control Cards */}
          {loading && tickets.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
              <p className="text-sm font-semibold text-slate-700">
                {tickets.length === 0
                  ? '아직 접수된 고장 신고가 없습니다.'
                  : '조건에 일치하는 신고 내역이 없습니다.'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {tickets.length === 0
                  ? '교원 신고 화면에서 증상을 선택해 신고하면 실시간으로 이곳에 표시됩니다.'
                  : '필터 또는 검색어를 초기화해 전체 목록을 확인하세요.'}
              </p>
              {tickets.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="mt-4 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  필터 초기화
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredTickets.map((ticket) => {
                const statusMeta = STATUS_META[ticket.status];
                const currentDraft =
                  noteDrafts[ticket.id] !== undefined
                    ? noteDrafts[ticket.id]
                    : ticket.adminNote;
                const isSaving = savingId === ticket.id;

                return (
                  <article
                    key={ticket.id}
                    className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
                  >
                    {/* Card Top: [교무실 배지] + [교원명 선생님] + [증상] */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex items-center rounded-md bg-[#0F2342]/10 px-2.5 py-1 text-xs font-bold text-[#0F2342]">
                            {ticket.department}
                          </span>
                          <h2 className="text-lg font-bold text-slate-900">
                            {ticket.teacherName} 선생님
                          </h2>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className={`text-xs font-bold ${statusMeta.textClass}`}>
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="mt-2.5 text-lg font-bold text-[#0F2342] leading-snug">
                          {ticket.symptom}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums shrink-0">
                        <span>{formatKoreanDateTime(ticket.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ticket.id}</span>
                      </div>
                    </div>

                    {/* Active Visit or Completion Memo Preview */}
                    {ticket.adminNote &&
                      (ticket.status === 'resolved' ? (
                        <div className="mt-3.5 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-emerald-700 shrink-0"
                            aria-hidden="true"
                          />
                          <span>조치 완료 안내: {ticket.adminNote}</span>
                        </div>
                      ) : (
                        <div className="mt-3.5 inline-flex items-center gap-2 rounded-lg border border-[#E3CC8B] bg-[#FAF3DF] px-3 py-2 text-xs font-semibold text-[#0F2342]">
                          <Clock
                            className="h-3.5 w-3.5 text-[#8E6914] shrink-0"
                            aria-hidden="true"
                          />
                          <span>현재 교원 안내 문구: {ticket.adminNote}</span>
                        </div>
                      ))}

                    {/* Quick Visit Schedule Chips (1-click 접수 & 안내 전송) */}
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500 mr-1">
                          빠른 방문 안내 (1클릭 접수):
                        </span>
                        {ADMIN_QUICK_MEMOS.map((memo) => {
                          const isCurrentMemo =
                            ticket.status === 'in_progress' &&
                            ticket.adminNote === memo;
                          return (
                            <button
                              key={memo}
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleStatusUpdate(ticket, 'in_progress', memo)
                              }
                              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
                                isCurrentMemo
                                  ? 'border-[#0F2342] bg-[#0F2342] text-white'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#0F2342] hover:bg-white hover:text-[#0F2342]'
                              }`}
                            >
                              {memo}
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Memo Input + Status Action Buttons */}
                      <div className="mt-3 flex flex-col gap-2.5 lg:flex-row lg:items-center">
                        <input
                          type="text"
                          value={currentDraft}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [ticket.id]: e.target.value,
                            }))
                          }
                          placeholder="직접 방문 안내 입력 (예: 3교시 후 11시 방문 예정)"
                          aria-label={`${ticket.teacherName} 선생님 방문 안내 메모`}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
                        />

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              handleStatusUpdate(
                                ticket,
                                'in_progress',
                                currentDraft || '방문 일정 확인 후 안내 예정'
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#17335E] disabled:opacity-50 whitespace-nowrap"
                          >
                            <Clock className="h-3.5 w-3.5 text-[#E8C96B]" />
                            접수(방문예정)
                          </button>

                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              handleStatusUpdate(
                                ticket,
                                'resolved',
                                getCompletionNote(ticket, currentDraft)
                              )
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
                              ticket.status === 'resolved'
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'bg-emerald-700 text-white hover:bg-emerald-800'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {ticket.status === 'resolved' ? '완료됨' : '완료 처리'}
                          </button>

                          {ticket.status !== 'pending' && (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleStatusUpdate(ticket, 'pending', currentDraft)
                              }
                              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                            >
                              대기로 변경
                            </button>
                          )}

                          {confirmDeleteId === ticket.id ? (
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5">
                              <span className="text-xs font-semibold text-red-700">
                                삭제?
                              </span>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleDeleteConfirmed(ticket.id)}
                                className="rounded bg-red-600 px-2 py-0.5 text-xs font-semibold text-white hover:bg-red-700"
                              >
                                확인
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded px-1.5 py-0.5 text-xs text-slate-600 hover:bg-white"
                              >
                                취소
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ticket.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 whitespace-nowrap"
                              aria-label="신고 삭제"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              삭제
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: IP-Free Teacher Personal Link Directory */}
      {activeTab === 'directory' && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0F2342] tabular-nums">
                교원 명단 및 전용 링크 ({filteredDirectory.length} / {teachers.length}명)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                구글 시트 &apos;교원명단&apos; 탭과 연동됩니다. 교원 PC 바탕화면에 개인 전용 바로가기(.url)를 배포하면 2클릭 즉시 신고가 가능합니다.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={dirQuery}
                  onChange={(e) => setDirQuery(e.target.value)}
                  placeholder="성명, 초성, 코드, 교무실..."
                  className="w-full sm:w-52 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none"
                />
              </div>
              <select
                value={dirDept}
                onChange={(e) => setDirDept(e.target.value)}
                aria-label="교무실 선택"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0F2342] focus:outline-none"
              >
                <option value="전체">전체 교무실 ({teachers.length})</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-500">
                  <th className="px-4 py-3 whitespace-nowrap">코드</th>
                  <th className="px-4 py-3 whitespace-nowrap">성명</th>
                  <th className="px-4 py-3 whitespace-nowrap">교무실(부서)</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    교원 PC 배포용 전용 링크
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDirectory.map((t) => (
                  <tr key={t.code} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-slate-500 tabular-nums">
                      {t.code}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {t.name}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{t.department}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(buildPersonalUrl(t.code), `url-${t.code}`)
                          }
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {copiedKey === `url-${t.code}` ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-700" />
                              복사됨
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3 text-slate-400" />
                              URL 복사
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadWindowsShortcut(t)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-[#0F2342] hover:bg-slate-50"
                        >
                          <Download className="h-3 w-3 text-[#B88A1E]" />
                          .url 저장
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
