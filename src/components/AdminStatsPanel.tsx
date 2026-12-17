import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, BarChart3, RefreshCw } from 'lucide-react';
import { RepairTicket, SymptomItem, TicketStatus } from '../types/ticket';

interface AdminStatsPanelProps {
  tickets: RepairTicket[];
  symptoms: SymptomItem[];
  loading: boolean;
  onRefresh: () => void;
  onInspectQuery?: (query: string) => void;
}

type PeriodRange = 'all' | '12m' | '6m' | '3m' | '1m';
type StatusScope = 'all' | TicketStatus;
type MonthlyChartMode = 'stacked' | 'trend';

interface MonthlyDatum {
  monthKey: string;
  label: string;
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
}

interface DepartmentDatum {
  department: string;
  shortLabel: string;
  count: number;
  resolved: number;
  share: number;
}

interface SymptomRankDatum {
  rank: number;
  symptom: string;
  shortLabel: string;
  count: number;
  share: number;
  resolved: number;
  unresolved: number;
}

const SYMPTOM_BAR_COLORS = [
  '#0F2342',
  '#1D3B6A',
  '#2E548E',
  '#B88A1E',
  '#047857',
  '#475569',
  '#64748B',
  '#94A3B8',
];

function parseTicketDate(createdAt: string): Date | null {
  if (!createdAt) return null;
  const direct = new Date(createdAt);
  if (!Number.isNaN(direct.getTime())) return direct;

  // Handle "YYYY.MM.DD HH:mm" or "YYYY-MM-DD HH:mm" formats if stored in sheet
  const normalized = createdAt.trim().replace(/\./g, '-').replace(' ', 'T');
  const retry = new Date(normalized);
  return Number.isNaN(retry.getTime()) ? null : retry;
}

function toMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthAxisLabel(monthKey: string, includeYear: boolean): string {
  const [y, m] = monthKey.split('-');
  const monthNum = Number(m);
  if (includeYear) {
    return `${y.slice(-2)}.${m}`;
  }
  return `${monthNum}월`;
}

function formatMonthFullLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  return `${y}년 ${Number(m)}월`;
}

function buildMonthSequence(startKey: string, endKey: string): string[] {
  const [sy, sm] = startKey.split('-').map(Number);
  const [ey, em] = endKey.split('-').map(Number);
  if (!sy || !sm || !ey || !em) return [];

  const keys: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 60) {
    keys.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return keys;
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

function extractBaseSymptom(rawSymptom: string, knownTitles: string[]): string {
  const cleaned = rawSymptom.trim();
  if (!cleaned) return '미분류 증상';

  // Match longest registered symptom title prefix first (handles custom titles with parentheses)
  for (const title of knownTitles) {
    if (
      cleaned === title ||
      cleaned.startsWith(`${title} (`) ||
      cleaned.startsWith(`${title} ·`)
    ) {
      return title;
    }
  }

  // Strip trailing parenthetical teacher note: "증상명 (상세 메모)"
  const parenIdx = cleaned.indexOf(' (');
  if (parenIdx > 0 && cleaned.endsWith(')')) {
    return cleaned.slice(0, parenIdx).trim();
  }

  // Legacy separator "카테고리 · 상세내용"
  const legacyDotIdx = cleaned.indexOf(' · ');
  if (legacyDotIdx > 0) {
    return cleaned.slice(0, legacyDotIdx).trim();
  }

  return cleaned;
}

interface MonthlyTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: MonthlyDatum;
  }>;
}

const MonthlyTooltip: React.FC<MonthlyTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md">
      <div className="font-bold text-[#0F2342]">
        {formatMonthFullLabel(datum.monthKey)}
      </div>
      <div className="mt-1.5 space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-5 text-slate-900 font-semibold">
          <span>총 접수</span>
          <span>{datum.total}건</span>
        </div>
        <div className="flex items-center justify-between gap-5 text-emerald-700">
          <span>완료</span>
          <span>{datum.resolved}건</span>
        </div>
        <div className="flex items-center justify-between gap-5 text-[#0F2342]">
          <span>방문예정·처리중</span>
          <span>{datum.inProgress}건</span>
        </div>
        <div className="flex items-center justify-between gap-5 text-amber-700">
          <span>대기</span>
          <span>{datum.pending}건</span>
        </div>
      </div>
    </div>
  );
};

interface DeptTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: DepartmentDatum;
  }>;
}

const DepartmentTooltip: React.FC<DeptTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md">
      <div className="font-bold text-[#0F2342]">{datum.department}</div>
      <div className="mt-1.5 space-y-1 font-mono tabular-nums text-slate-700">
        <div className="flex items-center justify-between gap-5 font-semibold text-slate-900">
          <span>접수 건수</span>
          <span>
            {datum.count}건 ({datum.share.toFixed(1)}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-5 text-emerald-700">
          <span>처리 완료</span>
          <span>{datum.resolved}건</span>
        </div>
      </div>
    </div>
  );
};

interface SymptomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: SymptomRankDatum;
  }>;
}

const SymptomTooltip: React.FC<SymptomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const datum = payload[0]?.payload;
  if (!datum) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-md max-w-xs">
      <div className="font-bold text-[#0F2342]">
        {String(datum.rank).padStart(2, '0')}. {datum.symptom}
      </div>
      <div className="mt-1.5 space-y-1 font-mono tabular-nums text-slate-700">
        <div className="flex items-center justify-between gap-5 font-semibold text-slate-900">
          <span>발생 건수</span>
          <span>
            {datum.count}건 ({datum.share.toFixed(1)}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-5 text-emerald-700">
          <span>완료</span>
          <span>{datum.resolved}건</span>
        </div>
        <div className="flex items-center justify-between gap-5 text-amber-700">
          <span>미완료</span>
          <span>{datum.unresolved}건</span>
        </div>
      </div>
    </div>
  );
};

export const AdminStatsPanel: React.FC<AdminStatsPanelProps> = ({
  tickets,
  symptoms,
  loading,
  onRefresh,
  onInspectQuery,
}) => {
  const [period, setPeriod] = useState<PeriodRange>('6m');
  const [statusScope, setStatusScope] = useState<StatusScope>('all');
  const [monthlyMode, setMonthlyMode] = useState<MonthlyChartMode>('stacked');
  const [showAllDepts, setShowAllDepts] = useState(false);

  const knownSymptomTitles = useMemo(
    () =>
      [...symptoms]
        .map((s) => s.title.trim())
        .filter(Boolean)
        .sort((a, b) => b.length - a.length),
    [symptoms]
  );

  // Filter tickets by period & status
  const { filteredTickets, monthRangeKeys } = useMemo(() => {
    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const currentMonthKey = toMonthKey(currentMonthStart);

    let cutoffDate: Date | null = null;
    let fixedMonths = 0;
    if (period === '1m') {
      cutoffDate = currentMonthStart;
      fixedMonths = 1;
    } else if (period === '3m') {
      cutoffDate = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      fixedMonths = 3;
    } else if (period === '6m') {
      cutoffDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      fixedMonths = 6;
    } else if (period === '12m') {
      cutoffDate = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      fixedMonths = 12;
    }

    const matched: RepairTicket[] = [];
    const parsedMonthKeys: string[] = [];

    for (const t of tickets) {
      if (statusScope !== 'all' && t.status !== statusScope) continue;
      const d = parseTicketDate(t.createdAt);
      if (cutoffDate) {
        if (!d || d < cutoffDate) continue;
      }
      matched.push(t);
      if (d) {
        parsedMonthKeys.push(toMonthKey(d));
      }
    }

    let keys: string[] = [];
    if (fixedMonths > 0 && cutoffDate) {
      keys = buildMonthSequence(toMonthKey(cutoffDate), currentMonthKey);
    } else if (parsedMonthKeys.length > 0) {
      const sorted = [...parsedMonthKeys].sort();
      const firstKey = sorted[0];
      const lastKey =
        sorted[sorted.length - 1] > currentMonthKey
          ? sorted[sorted.length - 1]
          : currentMonthKey;
      keys = buildMonthSequence(firstKey, lastKey);
      // Cap at recent 24 months if historical data is very wide
      if (keys.length > 24) {
        keys = keys.slice(keys.length - 24);
      }
    } else {
      const sixAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      keys = buildMonthSequence(toMonthKey(sixAgo), currentMonthKey);
    }

    return { filteredTickets: matched, monthRangeKeys: keys };
  }, [tickets, period, statusScope]);

  // 1. Monthly Trend Data
  const monthlyData: MonthlyDatum[] = useMemo(() => {
    const includeYear =
      monthRangeKeys.length > 0 &&
      monthRangeKeys[0].slice(0, 4) !==
        monthRangeKeys[monthRangeKeys.length - 1].slice(0, 4);

    const bucketMap = new Map<string, MonthlyDatum>();
    for (const key of monthRangeKeys) {
      bucketMap.set(key, {
        monthKey: key,
        label: formatMonthAxisLabel(key, includeYear),
        total: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0,
      });
    }

    for (const t of filteredTickets) {
      const d = parseTicketDate(t.createdAt);
      if (!d) continue;
      const key = toMonthKey(d);
      let entry = bucketMap.get(key);
      if (!entry) {
        entry = {
          monthKey: key,
          label: formatMonthAxisLabel(key, includeYear),
          total: 0,
          pending: 0,
          inProgress: 0,
          resolved: 0,
        };
        bucketMap.set(key, entry);
      }
      entry.total += 1;
      if (t.status === 'resolved') entry.resolved += 1;
      else if (t.status === 'in_progress') entry.inProgress += 1;
      else entry.pending += 1;
    }

    return Array.from(bucketMap.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );
  }, [filteredTickets, monthRangeKeys]);

  // 2. Department Stats Data
  const departmentData: DepartmentDatum[] = useMemo(() => {
    const total = filteredTickets.length;
    const map = new Map<string, { count: number; resolved: number }>();

    for (const t of filteredTickets) {
      const dept = t.department.trim() || '미지정';
      const cur = map.get(dept) || { count: 0, resolved: 0 };
      cur.count += 1;
      if (t.status === 'resolved') cur.resolved += 1;
      map.set(dept, cur);
    }

    return Array.from(map.entries())
      .map(([department, stat]) => ({
        department,
        shortLabel: truncateLabel(department, 11),
        count: stat.count,
        resolved: stat.resolved,
        share: total > 0 ? (stat.count / total) * 100 : 0,
      }))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.department.localeCompare(b.department, 'ko');
      });
  }, [filteredTickets]);

  // 3. Frequent Symptom Ranking Data
  const symptomRanking: SymptomRankDatum[] = useMemo(() => {
    const total = filteredTickets.length;
    const map = new Map<
      string,
      { count: number; resolved: number; unresolved: number }
    >();

    for (const t of filteredTickets) {
      const base = extractBaseSymptom(t.symptom, knownSymptomTitles);
      const cur = map.get(base) || { count: 0, resolved: 0, unresolved: 0 };
      cur.count += 1;
      if (t.status === 'resolved') cur.resolved += 1;
      else cur.unresolved += 1;
      map.set(base, cur);
    }

    return Array.from(map.entries())
      .sort((a, b) => {
        if (b[1].count !== a[1].count) return b[1].count - a[1].count;
        return a[0].localeCompare(b[0], 'ko');
      })
      .map(([symptom, stat], idx) => ({
        rank: idx + 1,
        symptom,
        shortLabel: truncateLabel(symptom, 14),
        count: stat.count,
        share: total > 0 ? (stat.count / total) * 100 : 0,
        resolved: stat.resolved,
        unresolved: stat.unresolved,
      }));
  }, [filteredTickets, knownSymptomTitles]);

  const summary = useMemo(() => {
    const total = filteredTickets.length;
    const resolved = filteredTickets.filter((t) => t.status === 'resolved').length;
    const resolutionRate = total > 0 ? (resolved / total) * 100 : 0;
    const topDept = departmentData[0] || null;
    const topSymptom = symptomRanking[0] || null;
    const peakMonth =
      monthlyData.reduce<MonthlyDatum | null>(
        (best, cur) => (!best || cur.total > best.total ? cur : best),
        null
      ) || null;

    return {
      total,
      resolved,
      resolutionRate,
      topDept,
      topSymptom,
      peakMonth,
    };
  }, [filteredTickets, departmentData, symptomRanking, monthlyData]);

  const visibleDepartments = showAllDepts
    ? departmentData
    : departmentData.slice(0, 8);
  const deptChartHeight = Math.max(220, visibleDepartments.length * 36 + 24);
  const topSymptomsChart = symptomRanking.slice(0, 8);
  const symptomChartHeight = Math.max(220, topSymptomsChart.length * 36 + 24);

  if (loading && tickets.length === 0) {
    return (
      <section className="space-y-4">
        <div className="h-14 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      {/* Control Bar: Period & Status Scope Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">
            조회 기간
          </span>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { value: '1m', label: '이번 달' },
                { value: '3m', label: '최근 3개월' },
                { value: '6m', label: '최근 6개월' },
                { value: '12m', label: '최근 1년' },
                { value: 'all', label: '전체 기간' },
              ] as { value: PeriodRange; label: string }[]
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPeriod(opt.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  period === opt.value
                    ? 'bg-white text-[#0F2342] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">
            처리 상태
          </span>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { value: 'all', label: '전체' },
                { value: 'pending', label: '대기' },
                { value: 'in_progress', label: '처리중' },
                { value: 'resolved', label: '완료' },
              ] as { value: StatusScope; label: string }[]
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusScope(opt.value)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusScope === opt.value
                    ? 'bg-white text-[#0F2342] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredTickets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <BarChart3
            className="mx-auto h-9 w-9 text-slate-300"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-bold text-slate-800">
            {tickets.length === 0
              ? '아직 집계할 PC 점검 요청 데이터가 없습니다.'
              : '선택한 기간과 상태 조건에 해당하는 접수 내역이 없습니다.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {tickets.length === 0
              ? '교원 화면에서 PC 점검 요청이 접수되면 월별 추이, 부서별 현황, 증상 순위가 자동으로 집계됩니다.'
              : '조회 기간을 전체 기간으로 변경하거나 상태 필터를 초기화해 확인하세요.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            {tickets.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setPeriod('all');
                  setStatusScope('all');
                }}
                className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17335E]"
              >
                전체 기간으로 보기
              </button>
            ) : (
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                데이터 새로고침
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* 4-Column Analytical Summary Strip */}
          <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white divide-x divide-y divide-slate-200 sm:grid-cols-4 sm:divide-y-0">
            <div className="px-5 py-4">
              <div className="text-xs font-medium text-slate-500">
                기간 내 총 접수
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-bold tabular-nums text-[#0F2342]">
                  {summary.total}
                </span>
                <span className="text-xs font-medium text-slate-500">건</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {summary.peakMonth && summary.peakMonth.total > 0
                  ? `최다월 ${formatMonthFullLabel(summary.peakMonth.monthKey)} · ${summary.peakMonth.total}건`
                  : '월별 집계 기준'}
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-xs font-medium text-slate-500">
                조치 완료율
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="font-mono text-2xl font-bold tabular-nums text-emerald-700">
                  {summary.resolutionRate.toFixed(1)}
                </span>
                <span className="text-xs font-medium text-slate-500">%</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                완료 {summary.resolved}건 / 전체 {summary.total}건
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-xs font-medium text-slate-500">
                최다 접수 부서
              </div>
              <div className="mt-1.5 truncate text-lg font-bold text-[#0F2342]">
                {summary.topDept ? summary.topDept.department : '-'}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {summary.topDept
                  ? `${summary.topDept.count}건 · 전체의 ${summary.topDept.share.toFixed(1)}%`
                  : '-'}
              </div>
            </div>

            <div className="px-5 py-4">
              <div className="text-xs font-medium text-slate-500">
                최다 발생 증상 1위
              </div>
              <div
                className="mt-1.5 truncate text-lg font-bold text-[#B88A1E]"
                title={summary.topSymptom?.symptom}
              >
                {summary.topSymptom ? summary.topSymptom.symptom : '-'}
              </div>
              <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                {summary.topSymptom
                  ? `${summary.topSymptom.count}건 · 전체의 ${summary.topSymptom.share.toFixed(1)}%`
                  : '-'}
              </div>
            </div>
          </div>

          {/* Chart 1: Monthly Trend Chart */}
          <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#0F2342]">
                  월별 PC 고장 접수 통계
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  월별 접수 건수 변화와 처리 상태 분포를 확인합니다.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                {monthlyMode === 'stacked' && (
                  <div className="flex items-center gap-3.5 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-xs bg-emerald-700"
                        aria-hidden="true"
                      />
                      완료
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-xs bg-[#0F2342]"
                        aria-hidden="true"
                      />
                      처리중
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-xs bg-amber-500"
                        aria-hidden="true"
                      />
                      대기
                    </span>
                  </div>
                )}

                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setMonthlyMode('stacked')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      monthlyMode === 'stacked'
                        ? 'bg-white text-[#0F2342] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    막대 차트
                  </button>
                  <button
                    type="button"
                    onClick={() => setMonthlyMode('trend')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      monthlyMode === 'trend'
                        ? 'bg-white text-[#0F2342] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    추이 그래프
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {monthlyMode === 'stacked' ? (
                  <BarChart
                    data={monthlyData}
                    margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                    barCategoryGap="28%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                    />
                    <Tooltip
                      content={<MonthlyTooltip />}
                      cursor={{ fill: '#F8FAFC' }}
                    />
                    <Bar
                      dataKey="resolved"
                      name="완료"
                      stackId="tickets"
                      fill="#047857"
                      maxBarSize={42}
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      dataKey="inProgress"
                      name="방문예정·처리중"
                      stackId="tickets"
                      fill="#0F2342"
                      maxBarSize={42}
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      dataKey="pending"
                      name="대기"
                      stackId="tickets"
                      fill="#F59E0B"
                      maxBarSize={42}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                ) : (
                  <AreaChart
                    data={monthlyData}
                    margin={{ top: 8, right: 16, left: -16, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient
                        id="pc119MonthlyGradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#0F2342"
                          stopOpacity={0.22}
                        />
                        <stop
                          offset="95%"
                          stopColor="#0F2342"
                          stopOpacity={0.01}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#64748B' }}
                    />
                    <Tooltip content={<MonthlyTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="total"
                      name="총 접수"
                      stroke="#0F2342"
                      strokeWidth={2.5}
                      fill="url(#pc119MonthlyGradient)"
                      dot={{ r: 3.5, fill: '#0F2342', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#B88A1E', stroke: '#FFFFFF', strokeWidth: 2 }}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          </article>

          {/* 2-Column Grid: Department Stats + Top Frequent Symptoms Ranking */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
            {/* Chart 2: Department Breakdown */}
            <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F2342]">
                    부서(교무실)별 접수 통계
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    총 {departmentData.length}개 부서 · 상위 접수 부서 순 정렬
                  </p>
                </div>
                {departmentData.length > 8 && (
                  <button
                    type="button"
                    onClick={() => setShowAllDepts((prev) => !prev)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-[#0F2342] whitespace-nowrap shrink-0"
                  >
                    {showAllDepts
                      ? '상위 8개만 보기'
                      : `전체 ${departmentData.length}개 보기`}
                  </button>
                )}
              </div>

              <div
                className="mt-4 w-full"
                style={{ height: `${deptChartHeight}px` }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={visibleDepartments}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortLabel"
                      width={96}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#1E293B', fontWeight: 600 }}
                    />
                    <Tooltip
                      content={<DepartmentTooltip />}
                      cursor={{ fill: '#F8FAFC' }}
                    />
                    <Bar
                      dataKey="count"
                      name="접수 건수"
                      radius={[0, 4, 4, 0]}
                      maxBarSize={22}
                      onClick={(barData) => {
                        const dept = (
                          barData?.payload as DepartmentDatum | undefined
                        )?.department;
                        if (dept && onInspectQuery) {
                          onInspectQuery(dept);
                        }
                      }}
                      className={onInspectQuery ? 'cursor-pointer' : undefined}
                    >
                      {visibleDepartments.map((entry, idx) => (
                        <Cell
                          key={entry.department}
                          fill={idx === 0 ? '#0F2342' : idx === 1 ? '#1E3A5F' : idx === 2 ? '#33537D' : '#64748B'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Compact Department Table */}
              <div className="mt-auto pt-4 border-t border-slate-100">
                <div className="divide-y divide-slate-100 text-xs">
                  {visibleDepartments.slice(0, 5).map((dept, idx) => (
                    <div
                      key={dept.department}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 font-mono text-[11px] font-bold text-slate-400 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="font-semibold text-slate-800 truncate">
                          {dept.department}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        <span className="font-bold text-[#0F2342]">
                          {dept.count}건
                        </span>
                        <span className="w-11 text-right text-slate-400">
                          {dept.share.toFixed(1)}%
                        </span>
                        {onInspectQuery && (
                          <button
                            type="button"
                            onClick={() => onInspectQuery(dept.department)}
                            title={`${dept.department} 접수 내역 바로 보기`}
                            className="inline-flex items-center gap-0.5 text-[11px] font-sans font-semibold text-slate-500 hover:text-[#0F2342]"
                          >
                            내역
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            {/* Chart 3: Top Frequent Symptoms Ranking */}
            <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F2342]">
                    자주 발생하는 증상 순위
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    총 {symptomRanking.length}개 증상 유형 · 빈도순 Top{' '}
                    {Math.min(8, symptomRanking.length)}
                  </p>
                </div>
              </div>

              <div
                className="mt-4 w-full"
                style={{ height: `${symptomChartHeight}px` }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topSymptomsChart}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortLabel"
                      width={122}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#1E293B', fontWeight: 600 }}
                    />
                    <Tooltip
                      content={<SymptomTooltip />}
                      cursor={{ fill: '#F8FAFC' }}
                    />
                    <Bar
                      dataKey="count"
                      name="발생 건수"
                      radius={[0, 4, 4, 0]}
                      maxBarSize={22}
                      onClick={(barData) => {
                        const sym = (
                          barData?.payload as SymptomRankDatum | undefined
                        )?.symptom;
                        if (sym && onInspectQuery) {
                          onInspectQuery(sym);
                        }
                      }}
                      className={onInspectQuery ? 'cursor-pointer' : undefined}
                    >
                      {topSymptomsChart.map((entry, idx) => (
                        <Cell
                          key={entry.symptom}
                          fill={
                            SYMPTOM_BAR_COLORS[idx % SYMPTOM_BAR_COLORS.length]
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Ranked Symptom Breakdown Table */}
              <div className="mt-auto pt-4 border-t border-slate-100">
                <div className="divide-y divide-slate-100 text-xs">
                  {symptomRanking.slice(0, 5).map((item) => (
                    <div
                      key={item.symptom}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-5 font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                            item.rank === 1
                              ? 'text-[#B88A1E]'
                              : item.rank <= 3
                              ? 'text-[#0F2342]'
                              : 'text-slate-400'
                          }`}
                        >
                          {String(item.rank).padStart(2, '0')}
                        </span>
                        <span
                          className="font-semibold text-slate-800 truncate"
                          title={item.symptom}
                        >
                          {item.symptom}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        <span className="font-bold text-[#0F2342]">
                          {item.count}건
                        </span>
                        <span className="w-11 text-right text-slate-400">
                          {item.share.toFixed(1)}%
                        </span>
                        {onInspectQuery && (
                          <button
                            type="button"
                            onClick={() => onInspectQuery(item.symptom)}
                            title={`${item.symptom} 접수 내역 바로 보기`}
                            className="inline-flex items-center gap-0.5 text-[11px] font-sans font-semibold text-slate-500 hover:text-[#0F2342]"
                          >
                            내역
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </>
      )}
    </section>
  );
};
