import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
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
  DEFAULT_ADMIN_PIN,
  exportTicketsToCsv,
  formatKoreanDateTime,
  getAdminPin,
  getGasWebAppUrl,
} from '../services/gasApi';
import { RepairTicket, STATUS_META, TicketStatus } from '../types/ticket';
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

  const [activeTab, setActiveTab] = useState<AdminTab>('tickets');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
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
    let urgentOpen = 0;
    for (const t of tickets) {
      if (t.status === 'pending') pending++;
      else if (t.status === 'in_progress') inProgress++;
      else if (t.status === 'resolved') resolved++;
      if (t.urgency === 'urgent' && t.status !== 'resolved') urgentOpen++;
    }
    return { total: tickets.length, pending, inProgress, resolved, urgentOpen };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (urgentOnly && t.urgency !== 'urgent') return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.teacherName.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.teacherCode.toLowerCase().includes(q) ||
        t.wiredIp.toLowerCase().includes(q) ||
        t.wirelessIp.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, urgentOnly, searchQuery]);

  const departments = useMemo(
    () => getDepartmentsFromList(teachers),
    [teachers]
  );

  const filteredDirectory = useMemo(
    () => filterTeachers(dirQuery, dirDept, teachers),
    [dirQuery, dirDept, teachers]
  );

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = getAdminPin();
    if (pinInput.trim() === expected) {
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
    if (!value || value === '미등록') return;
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
    try {
      await onUpdateTicket(ticket.id, nextStatus, noteToSave);
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteConfirmed = async (id: string) => {
    setSavingId(id);
    try {
      await onDeleteTicket(id);
      if (selectedTicketId === id) setSelectedTicketId(null);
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
              className="w-full rounded-lg bg-[#0F2342] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#17335E]"
            >
              관제 화면 열기
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>
              초기 PIN: <strong className="font-mono text-slate-700">{DEFAULT_ADMIN_PIN}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setPinInput(getAdminPin());
                setPinError('');
              }}
              className="font-medium text-[#0F2342] underline-offset-2 hover:underline"
            >
              PIN 자동 입력
            </button>
          </div>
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
            PC 고장 신고 관제 대시보드
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>
              연동 모드:{' '}
              <strong className="font-semibold text-slate-700">
                {gasConfigured ? 'Google Apps Script 웹앱' : '로컬 브라우저 저장소 (GAS 미연결)'}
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
            {counts.urgentOpen > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-red-600 tabular-nums">
                  미처리 긴급 {counts.urgentOpen}건
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void onSyncTeachers()}
            disabled={syncingTeachers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2342] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Users
              className={`h-3.5 w-3.5 text-[#B88A1E] ${
                syncingTeachers ? 'animate-pulse' : ''
              }`}
            />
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
              label: '접수 대기',
              value: counts.pending,
              accent: 'text-amber-700',
            },
            {
              key: 'in_progress',
              label: '처리 중',
              value: counts.inProgress,
              accent: 'text-[#17335E]',
            },
            {
              key: 'resolved',
              label: '처리 완료',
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
              <div className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${kpi.accent}`}>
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
            className={`pb-1 text-sm font-bold transition-colors border-b-2 whitespace-nowrap ${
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
            className={`pb-1 text-sm font-bold transition-colors border-b-2 whitespace-nowrap tabular-nums ${
              activeTab === 'directory'
                ? 'border-[#0F2342] text-[#0F2342]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            교원 {teachers.length}명 IP · 전용 링크 배포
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

      {/* TAB 1: Real-Time Tickets Control */}
      {activeTab === 'tickets' && (
        <section className="rounded-xl border border-slate-200 bg-white">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(
                  [
                    { value: 'all', label: '전체' },
                    { value: 'pending', label: '접수대기' },
                    { value: 'in_progress', label: '처리중' },
                    { value: 'resolved', label: '처리완료' },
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

              <button
                type="button"
                onClick={() => setUrgentOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  urgentOnly
                    ? 'border-red-600 bg-red-50 text-red-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                긴급만 보기
              </button>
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
                placeholder="성명, 부서, IP, 증상 검색..."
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

          {/* Ticket Table */}
          {loading && tickets.length === 0 ? (
            <div className="space-y-2 p-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 animate-pulse rounded bg-slate-100" />
              ))}
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-semibold text-slate-700">
                {tickets.length === 0
                  ? '아직 접수된 고장 신고가 없습니다.'
                  : '조건에 일치하는 신고 내역이 없습니다.'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {tickets.length === 0
                  ? '교원 신고 화면에서 고장 신고를 접수하면 실시간으로 이곳에 표시됩니다.'
                  : '필터 또는 검색어를 초기화해 전체 목록을 확인하세요.'}
              </p>
              {tickets.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setUrgentOnly(false);
                    setSearchQuery('');
                  }}
                  className="mt-4 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  필터 초기화
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <th className="px-4 py-3 whitespace-nowrap">접수시각 · 번호</th>
                    <th className="px-4 py-3 whitespace-nowrap">교원 · 부서</th>
                    <th className="px-4 py-3 whitespace-nowrap">유선 / 무선 IP</th>
                    <th className="px-4 py-3">고장 유형 · 증상</th>
                    <th className="px-4 py-3 whitespace-nowrap">상태 처리</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">관리</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTickets.map((ticket) => {
                    const isExpanded = selectedTicketId === ticket.id;
                    const statusMeta =
                      STATUS_META[ticket.status] || STATUS_META.pending;
                    const currentDraft =
                      noteDrafts[ticket.id] !== undefined
                        ? noteDrafts[ticket.id]
                        : ticket.adminNote;
                    const isSaving = savingId === ticket.id;

                    return (
                      <React.Fragment key={ticket.id}>
                        <tr
                          className={`transition-colors hover:bg-slate-50/80 ${
                            isExpanded ? 'bg-slate-50/70' : ''
                          }`}
                        >
                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <div className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                              {formatKoreanDateTime(ticket.createdAt)}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                              {ticket.id}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <div className="font-semibold text-slate-900">
                              {ticket.teacherName}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              {ticket.department}{' '}
                              <span className="font-mono text-[11px] text-slate-400">
                                ({ticket.teacherCode})
                              </span>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <div className="flex items-center gap-1.5 font-mono text-xs text-slate-800 tabular-nums">
                              <span>{ticket.wiredIp}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(ticket.wiredIp, `w-${ticket.id}`)
                                }
                                className="rounded p-0.5 text-slate-400 hover:text-[#0F2342]"
                                title="유선 IP 복사"
                              >
                                {copiedKey === `w-${ticket.id}` ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
                              <span>무선 {ticket.wirelessIp}</span>
                              {ticket.wirelessIp !== '미등록' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(ticket.wirelessIp, `wl-${ticket.id}`)
                                  }
                                  className="rounded p-0.5 text-slate-400 hover:text-[#0F2342]"
                                  title="무선 IP 복사"
                                >
                                  {copiedKey === `wl-${ticket.id}` ? (
                                    <Check className="h-3 w-3 text-emerald-700" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top max-w-xs">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-[#0F2342]">
                                {ticket.category}
                              </span>
                              {ticket.urgency === 'urgent' && (
                                <span className="font-bold text-red-600">· 긴급</span>
                              )}
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                              {ticket.description}
                            </p>
                            {ticket.visitNote && (
                              <p className="mt-1 text-[11px] text-slate-400">
                                방문: {ticket.visitNote}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3.5 align-top whitespace-nowrap">
                            <div className="inline-flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
                              {(
                                [
                                  { value: 'pending', label: '대기' },
                                  { value: 'in_progress', label: '처리중' },
                                  { value: 'resolved', label: '완료' },
                                ] as { value: TicketStatus; label: string }[]
                              ).map((st) => {
                                const active = ticket.status === st.value;
                                return (
                                  <button
                                    key={st.value}
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() =>
                                      handleStatusUpdate(ticket, st.value)
                                    }
                                    className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
                                      active
                                        ? st.value === 'resolved'
                                          ? 'bg-emerald-700 text-white'
                                          : st.value === 'in_progress'
                                          ? 'bg-[#0F2342] text-white'
                                          : 'bg-amber-600 text-white'
                                        : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                );
                              })}
                            </div>
                            <div
                              className={`mt-1 text-[11px] font-medium ${statusMeta.textClass}`}
                            >
                              {ticket.status === 'resolved' && ticket.resolvedAt
                                ? `완료 ${formatKoreanDateTime(ticket.resolvedAt)}`
                                : statusMeta.label}
                            </div>
                          </td>

                          <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedTicketId(isExpanded ? null : ticket.id)
                              }
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {isExpanded ? '닫기' : '메모·상세'}
                            </button>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={6} className="px-5 py-4">
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                                <div className="flex-1">
                                  <label
                                    htmlFor={`note-${ticket.id}`}
                                    className="block text-xs font-semibold text-[#0F2342]"
                                  >
                                    관리자 조치 메모 (교원 신고 현황 화면에 표시됩니다)
                                  </label>
                                  <input
                                    id={`note-${ticket.id}`}
                                    type="text"
                                    value={currentDraft}
                                    onChange={(e) =>
                                      setNoteDrafts((prev) => ({
                                        ...prev,
                                        [ticket.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="예: LAN 케이블 교체 및 IP 재할당 완료"
                                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
                                  />
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() =>
                                      handleStatusUpdate(
                                        ticket,
                                        ticket.status,
                                        currentDraft
                                      )
                                    }
                                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    메모 저장
                                  </button>
                                  {ticket.status !== 'resolved' && (
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() =>
                                        handleStatusUpdate(
                                          ticket,
                                          'resolved',
                                          currentDraft || '현장 점검 및 조치 완료'
                                        )
                                      }
                                      className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                                    >
                                      메모 저장 후 완료 처리
                                    </button>
                                  )}

                                  {confirmDeleteId === ticket.id ? (
                                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5">
                                      <span className="text-xs font-semibold text-red-700">
                                        삭제할까요?
                                      </span>
                                      <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() =>
                                          handleDeleteConfirmed(ticket.id)
                                        }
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
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 whitespace-nowrap"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      삭제
                                    </button>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Static 92-Teacher IP & Personal Link Directory */}
      {activeTab === 'directory' && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0F2342] tabular-nums">
                교원 IP 매핑표 ({filteredDirectory.length} / {teachers.length}명)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                구글 시트 &apos;교원명단&apos; 탭과 연동됩니다. 각 교원 PC 바탕화면에 개인 전용 바로가기(.url)를 배포하면 즉시 자동 인식됩니다.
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
                  placeholder="이름, 초성, 코드, IP..."
                  className="w-full sm:w-52 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none"
                />
              </div>
              <select
                value={dirDept}
                onChange={(e) => setDirDept(e.target.value)}
                aria-label="부서 선택"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0F2342] focus:outline-none"
              >
                <option value="전체">전체 부서 ({teachers.length})</option>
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
                  <th className="px-4 py-3 whitespace-nowrap">소속 부서</th>
                  <th className="px-4 py-3 whitespace-nowrap">유선 LAN IP</th>
                  <th className="px-4 py-3 whitespace-nowrap">무선 Wi-Fi IP</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    교원 PC 배포용 링크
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
                    <td className="px-4 py-2.5 font-mono text-slate-800 tabular-nums">
                      <button
                        type="button"
                        onClick={() => handleCopy(t.wiredIp, `dw-${t.code}`)}
                        className="inline-flex items-center gap-1.5 hover:text-[#0F2342]"
                      >
                        <span>{t.wiredIp}</span>
                        {copiedKey === `dw-${t.code}` ? (
                          <Check className="h-3 w-3 text-emerald-700" />
                        ) : (
                          <Copy className="h-3 w-3 text-slate-300" />
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-600">
                      {t.wirelessIp === '미등록' ? (
                        <span className="text-slate-400">미등록</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCopy(t.wirelessIp, `dwl-${t.code}`)}
                          className="inline-flex items-center gap-1.5 hover:text-[#0F2342]"
                        >
                          <span>{t.wirelessIp}</span>
                          {copiedKey === `dwl-${t.code}` ? (
                            <Check className="h-3 w-3 text-emerald-700" />
                          ) : (
                            <Copy className="h-3 w-3 text-slate-300" />
                          )}
                        </button>
                      )}
                    </td>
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
