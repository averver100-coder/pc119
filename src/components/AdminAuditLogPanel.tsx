import React, { useMemo, useState } from 'react';
import { RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import { formatAuditDateTime } from '../services/gasApi';
import { AuditLogEntry } from '../types/ticket';

interface AdminAuditLogPanelProps {
  logs: AuditLogEntry[];
  loading: boolean;
  error?: string;
  onRefresh: () => void;
}

function getEventBadgeClass(eventName: string): string {
  const e = eventName.trim();
  if (e.includes('접수')) {
    return 'bg-blue-50 text-blue-700 border border-blue-200';
  }
  if (e.includes('상태') || e.includes('완료')) {
    return 'bg-[#FAF3DF] text-[#8E6914] border border-[#E3CC8B]';
  }
  if (e.includes('증상')) {
    return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
  }
  if (e.includes('백업') || e.includes('복원')) {
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  if (e.includes('삭제')) {
    return 'bg-red-50 text-red-700 border border-red-200';
  }
  return 'bg-slate-100 text-slate-700 border border-slate-200';
}

export const AdminAuditLogPanel: React.FC<AdminAuditLogPanelProps> = ({
  logs,
  loading,
  error,
  onRefresh,
}) => {
  const [query, setQuery] = useState('');
  const [eventFilter, setEventFilter] = useState('전체');

  const eventTypes = useMemo(() => {
    const set = new Set<string>();
    for (const item of logs) {
      if (item.event) {
        set.add(item.event);
      }
    }
    return Array.from(set);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((item) => {
      if (eventFilter !== '전체' && item.event !== eventFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.timestamp.toLowerCase().includes(q) ||
        formatAuditDateTime(item.timestamp).toLowerCase().includes(q) ||
        item.actor.toLowerCase().includes(q) ||
        item.event.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q)
      );
    });
  }, [logs, eventFilter, query]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#B88A1E]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#0F2342] tabular-nums">
              감사로그 ({filteredLogs.length} / {logs.length}건)
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            구글 시트 &apos;감사로그&apos; 탭과 연동됩니다. 요청 접수, 상태 변경, 증상 관리, 수동 백업/복원 이력이 최신순으로 표시됩니다.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="작업자, 구분, 상세내용 검색..."
              className="w-full sm:w-56 rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="검색어 지우기"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            aria-label="감사로그 구분 필터"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0F2342] focus:outline-none"
          >
            <option value="전체">전체 구분 ({logs.length})</option>
            {eventTypes.map((ev) => (
              <option key={ev} value={ev}>
                {ev}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            새로고침
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
        >
          {error}
        </div>
      )}

      {loading && logs.length === 0 ? (
        <div className="space-y-2.5 p-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-11 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {logs.length === 0
              ? '기록된 감사로그가 아직 없습니다.'
              : '검색 조건에 일치하는 감사로그가 없습니다.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {logs.length === 0
              ? '점검 요청 접수, 상태 변경, 증상 수정, 백업/복원 등을 실행하면 자동으로 기록됩니다.'
              : '필터 또는 검색어를 초기화해 전체 로그를 확인하세요.'}
          </p>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setEventFilter('전체');
              }}
              className="mt-4 rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              필터 초기화
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-500">
                <th className="px-4 py-3 whitespace-nowrap">일시</th>
                <th className="px-4 py-3 whitespace-nowrap">작업자</th>
                <th className="px-4 py-3 whitespace-nowrap">구분</th>
                <th className="px-4 py-3 whitespace-nowrap">상세내용</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log, idx) => (
                <tr
                  key={`${log.timestamp}-${log.event}-${idx}`}
                  className="hover:bg-slate-50/70"
                >
                  <td className="px-4 py-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                    {formatAuditDateTime(log.timestamp)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                    {log.actor}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${getEventBadgeClass(
                        log.event
                      )}`}
                    >
                      {log.event}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700 break-words">
                    {log.detail || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
