import React, { useEffect, useMemo, useState } from 'react';
import { Search, UserCheck, X } from 'lucide-react';
import { TeacherInfo } from '../data/teacherMap';
import { filterTeachers } from '../utils/teacherRecognition';

interface OnboardingModalProps {
  isOpen: boolean;
  isFirstVisit: boolean;
  teachers: TeacherInfo[];
  currentTeacher: TeacherInfo | null;
  onComplete: (teacher: TeacherInfo) => void;
  onClose?: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  isFirstVisit,
  teachers,
  currentTeacher,
  onComplete,
  onClose,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [matchedCode, setMatchedCode] = useState<string | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNameInput(currentTeacher?.name || '');
      setMatchedCode(currentTeacher?.code || null);
      setShowSuggestions(false);
    }
  }, [isOpen, currentTeacher]);

  const suggestions = useMemo(() => {
    const q = nameInput.trim();
    if (!q) return [];
    return filterTeachers(q, '전체', teachers).slice(0, 6);
  }, [nameInput, teachers]);

  const hasExactMatch = useMemo(() => {
    const q = nameInput.trim();
    if (!q) return false;
    return suggestions.some((t) => t.name === q);
  }, [nameInput, suggestions]);

  if (!isOpen) return null;

  const handlePickSuggestion = (picked: TeacherInfo) => {
    setNameInput(picked.name);
    setMatchedCode(picked.code);
    setShowSuggestions(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = nameInput.trim();
    if (!cleanedName) return;

    const exactRosterMatch =
      (matchedCode && teachers.find((t) => t.code === matchedCode && t.name === cleanedName)) ||
      teachers.find((t) => t.name === cleanedName);

    if (exactRosterMatch) {
      onComplete({
        code: exactRosterMatch.code,
        name: exactRosterMatch.name,
        department: exactRosterMatch.department,
      });
      return;
    }

    onComplete({
      code: `custom_${Date.now()}`,
      name: cleanedName,
      department: currentTeacher?.department && currentTeacher.department !== '미지정' ? currentTeacher.department : '미지정',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isFirstVisit && onClose) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F294A] text-[#E8C96B] ring-1 ring-[#C59B27]/40 shadow-xs"
              aria-hidden="true"
            >
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="onboarding-modal-title"
                className="text-base sm:text-lg font-bold text-[#0F294A] leading-snug"
              >
                {isFirstVisit ? '쌤PC 시작하기' : '등록된 선생님 정보 변경'}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[#A67C1B]">
                상일미디어고등학교 교육정보부
              </p>
            </div>
          </div>

          {!isFirstVisit && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="창 닫기"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <p className="mt-4 rounded-xl border border-[#0F294A]/15 bg-slate-50 px-4 py-3 text-xs sm:text-[13px] leading-relaxed text-slate-700">
          반갑습니다! 원활한 PC 점검 지원을 위해 선생님 성만 한 번 등록해 주세요.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="relative">
            <label
              htmlFor="onboarding-name-input"
              className="block text-xs font-semibold text-slate-700"
            >
              선생님 성함 <span className="text-red-500">*</span>
            </label>
            <div className="relative mt-2">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-amber-500"
                aria-hidden="true"
              />
              <input
                id="onboarding-name-input"
                type="text"
                required
                autoFocus
                value={nameInput}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setMatchedCode(null);
                  setShowSuggestions(true);
                }}
                placeholder="성함 입력 (예: 홍길동)"
                className="w-full rounded-xl border-2 border-amber-400/80 bg-white py-4 pl-12 pr-11 text-xl font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal shadow-[0_0_16px_rgba(251,191,36,0.35)] focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20 focus:shadow-[0_0_22px_rgba(251,191,36,0.55)] transition-all"
              />
              {nameInput && (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput('');
                    setMatchedCode(null);
                  }}
                  aria-label="성함 지우기"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {showSuggestions && nameInput.trim().length > 0 && (
              <div className="mt-1.5 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-md divide-y divide-slate-100 z-20 relative">
                {suggestions.map((t) => (
                  <button
                    key={t.code}
                    type="button"
                    onClick={() => handlePickSuggestion(t)}
                    className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-slate-900">{t.name}</span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600 truncate">
                        {t.department}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-[#0F294A] shrink-0">
                      선택
                    </span>
                  </button>
                ))}
                {!hasExactMatch && (
                  <button
                    type="button"
                    onClick={() => setShowSuggestions(false)}
                    className="flex w-full items-center justify-between gap-2 bg-[#FAF3DF]/85 px-3.5 py-2.5 text-left text-xs hover:bg-[#FAF3DF]"
                  >
                    <span className="font-bold text-[#0F2342]">
                      ✏️ &apos;{nameInput.trim()}&apos; 선생님으로 바로 접수
                    </span>
                    <span className="text-[11px] font-semibold text-[#A67C1B] shrink-0">
                      직접 입력
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            {!isFirstVisit && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                취소
              </button>
            )}
            <button
              type="submit"
              disabled={!nameInput.trim()}
              className={`rounded-xl bg-[#0F294A] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1a3d6b] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B27] ${
                isFirstVisit ? 'w-full' : ''
              }`}
            >
              {isFirstVisit ? '시작하기' : '변경 저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
