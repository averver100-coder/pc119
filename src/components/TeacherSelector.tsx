import React, { useEffect, useMemo, useState } from 'react';
import { Search, UserCheck, X } from 'lucide-react';
import { TeacherInfo } from '../data/teacherMap';
import {
  filterTeachers,
  getDepartmentsFromList,
} from '../utils/teacherRecognition';

interface TeacherSelectorProps {
  teachers: TeacherInfo[];
  selectedCode?: string;
  onSelect: (teacher: TeacherInfo) => void;
  onDraftChange?: (draft: TeacherInfo | null) => void;
  onCancel?: () => void;
  title?: string;
}

export const TeacherSelector: React.FC<TeacherSelectorProps> = ({
  teachers,
  selectedCode,
  onSelect,
  onDraftChange,
  onCancel,
  title = '교원 선택 (성명 · 초성 · 교무실 검색)',
}) => {
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('전체');

  const isFirstVisit = !selectedCode;
  const trimmedQuery = query.trim();
  const hasActiveFilter = trimmedQuery.length > 0 || department !== '전체';

  const departments = useMemo(
    () => getDepartmentsFromList(teachers),
    [teachers]
  );

  const filtered = useMemo(
    () => (hasActiveFilter ? filterTeachers(query, department, teachers) : []),
    [hasActiveFilter, query, department, teachers]
  );

  const exactMatch = useMemo(() => {
    if (!trimmedQuery) return null;
    return filtered.find((t) => t.name === trimmedQuery) || null;
  }, [filtered, trimmedQuery]);

  const buildCustomTeacher = (): TeacherInfo => ({
    code: `custom_${trimmedQuery}`,
    name: trimmedQuery,
    department: department !== '전체' ? department : '미지정',
  });

  useEffect(() => {
    if (!onDraftChange) return;
    if (!trimmedQuery) {
      onDraftChange(null);
      return;
    }
    if (exactMatch) {
      onDraftChange(exactMatch);
      return;
    }
    onDraftChange({
      code: `custom_${trimmedQuery}`,
      name: trimmedQuery,
      department: department !== '전체' ? department : '미지정',
    });
  }, [trimmedQuery, department, exactMatch, onDraftChange]);

  const handleConfirmDirectEntry = () => {
    if (!trimmedQuery) return;
    if (exactMatch) {
      onSelect(exactMatch);
      return;
    }
    onSelect(buildCustomTeacher());
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      {isFirstVisit ? (
        <div className="relative rounded-2xl p-[2px] overflow-hidden bg-[#0F294A]/15 shadow-xs">
          <div className="gold-border-beam pointer-events-none" aria-hidden="true" />
          <div className="relative z-10 rounded-[14px] bg-white overflow-hidden">
            <div className="bg-gradient-to-br from-slate-50 to-blue-50/60 p-4 sm:p-4.5">
              <div className="flex items-start gap-3.5">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F294A] text-[#E8C96B] ring-1 ring-[#C59B27]/40 shadow-xs"
                  aria-hidden="true"
                >
                  <UserCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm sm:text-base font-bold text-[#0F294A] leading-snug">
                    선생님, 처음 방문하셨네요! 👋
                  </h2>
                  <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-slate-700">
                    아래 검색창에 선생님 성함이나 초성(예: ㄱㅇㅅ)을 검색해 지정해
                    주세요. 한 번만 선택하시면 자동 기억되어, 다음부터는 이름 검색
                    없이 바로 PC 점검을 요청하실 수 있습니다.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-[#0F2342]">{title}</h2>
            <p className="mt-1 text-xs text-slate-500">
              성명, 초성(예: ㄱㅇㅅ) 또는 교무실을 선택해 교원을 변경할 수 있습니다.
            </p>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <X className="h-3.5 w-3.5" />
              닫기
            </button>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmedQuery) {
                e.preventDefault();
                handleConfirmDirectEntry();
              }
            }}
            placeholder="선생님 성함이나 초성(예: ㄱㅇㅅ)을 입력하세요..."
            autoFocus
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="검색어 지우기"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          aria-label="교무실 필터"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/15 sm:w-48"
        >
          <option value="전체">전체 교무실 ({teachers.length})</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      {!hasActiveFilter ? (
        <div className="mt-3 flex items-center justify-between rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-500">
          <span>
            성함·초성을 1글자 이상 입력하거나 교무실을 선택하면 교원 목록이 표시됩니다.
          </span>
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">검색 결과 {filtered.length}명</span>
            <span>선택 후 다음 방문부터 2클릭 바로 점검 요청 가능</span>
          </div>

          <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
            {trimmedQuery.length > 0 && !exactMatch && (
              <button
                type="button"
                onClick={handleConfirmDirectEntry}
                className="flex w-full items-center justify-between gap-3 bg-[#FAF3DF]/90 px-4 py-3.5 text-left transition-colors hover:bg-[#FAF3DF] focus-visible:bg-[#FAF3DF] focus-visible:outline-none"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-sm font-bold text-[#0F2342]">
                    ✏️ &apos;{trimmedQuery}&apos; 선생님으로 바로 접수
                  </span>
                </div>
                <span className="rounded bg-[#0F2342] px-2.5 py-1 text-[11px] font-semibold text-white shrink-0">
                  바로 확정
                </span>
              </button>
            )}

            {filtered.map((teacher) => {
              const isSelected = teacher.code === selectedCode;
              return (
                <button
                  key={teacher.code}
                  type="button"
                  onClick={() => onSelect(teacher)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none ${
                    isSelected ? 'bg-[#FAF3DF]/70' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-sm font-bold text-slate-900">
                      {teacher.name}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-sm text-slate-600 truncate">
                      {teacher.department}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                    {teacher.code}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
