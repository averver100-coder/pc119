import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { TeacherInfo } from '../data/teacherMap';
import {
  filterTeachers,
  getDepartmentsFromList,
} from '../utils/teacherRecognition';

interface TeacherSelectorProps {
  teachers: TeacherInfo[];
  selectedCode?: string;
  onSelect: (teacher: TeacherInfo) => void;
  onCancel?: () => void;
  title?: string;
}

export const TeacherSelector: React.FC<TeacherSelectorProps> = ({
  teachers,
  selectedCode,
  onSelect,
  onCancel,
  title = '교원 선택 (이름 · 초성 · 부서 · IP 검색)',
}) => {
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('전체');

  const departments = useMemo(
    () => getDepartmentsFromList(teachers),
    [teachers]
  );

  const filtered = useMemo(
    () => filterTeachers(query, department, teachers),
    [query, department, teachers]
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-[#0F2342]">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">
            성명, 초성(예: ㄱㅇㅅ), 부서명 또는 IP 끝자리로 검색해 선택하면 브라우저에 자동 기억됩니다.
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
            placeholder="이름, 초성(ㄱㅇㅅ), 부서, 코드(t041), IP 입력..."
            autoFocus
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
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
          aria-label="부서 필터"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15 sm:w-48"
        >
          <option value="전체">전체 부서 ({teachers.length})</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <span className="tabular-nums">검색 결과 {filtered.length}명</span>
        <span>선택 즉시 유·무선 IP가 자동 입력됩니다</span>
      </div>

      <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-500">
            일치하는 교원 정보가 없습니다. 검색어나 부서를 다시 확인해 주세요.
          </div>
        ) : (
          filtered.map((teacher) => {
            const isSelected = teacher.code === selectedCode;
            return (
              <button
                key={teacher.code}
                type="button"
                onClick={() => onSelect(teacher)}
                className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none ${
                  isSelected ? 'bg-[#FAF3DF]/70' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-slate-900">{teacher.name}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600 truncate">{teacher.department}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      {teacher.code}
                    </span>
                  </div>
                </div>
                <div className="hidden sm:flex items-center gap-3 text-xs font-mono tabular-nums text-slate-500 shrink-0">
                  <span>유선 {teacher.wiredIp}</span>
                  <span className="text-slate-300">/</span>
                  <span>무선 {teacher.wirelessIp}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
