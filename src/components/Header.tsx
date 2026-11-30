import React from 'react';

export type AppMode = 'teacher' | 'admin';

interface HeaderProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  pendingCount: number;
}

function SchoolShieldEmblem() {
  return (
    <div
      className="flex h-10 w-10 shrink-0 items-center justify-center bg-transparent"
      aria-label="상일미디어고등학교 엠블럼"
      title="상일미디어고등학교"
    >
      <svg
        viewBox="0 0 40 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-9 w-9"
        aria-hidden="true"
      >
        <path
          d="M20 2.5L4.5 8.5V20.5C4.5 30.8 11.1 38.6 20 41.5C28.9 38.6 35.5 30.8 35.5 20.5V8.5L20 2.5Z"
          stroke="#0F2342"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M20 6.2L8.2 10.8V20.4C8.2 28.4 13.3 34.6 20 37.2C26.7 34.6 31.8 28.4 31.8 20.4V10.8L20 6.2Z"
          stroke="#C59B27"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M20 11.5V31.5M12.5 19.5H27.5"
          stroke="#0F2342"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.35"
        />
        <path
          d="M20 14.2L24.5 20.2L20 26.2L15.5 20.2L20 14.2Z"
          fill="#C59B27"
          fillOpacity="0.18"
          stroke="#C59B27"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export const Header: React.FC<HeaderProps> = ({ mode, onModeChange, pendingCount }) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => onModeChange('teacher')}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2342] rounded-md shrink-0"
        >
          <SchoolShieldEmblem />
          <span className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
            <span className="text-[#B88A1E] font-extrabold">PC119</span>{' '}
            <span className="text-[#0F2342]">교원 PC 고장신고</span>
          </span>
        </button>

        <nav
          aria-label="화면 모드 전환"
          className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => onModeChange('teacher')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2342] ${
              mode === 'teacher'
                ? 'bg-[#0F2342] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0F2342]'
            }`}
          >
            교원 신고 화면
          </button>
          <button
            type="button"
            onClick={() => onModeChange('admin')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2342] ${
              mode === 'admin'
                ? 'bg-[#0F2342] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#0F2342]'
            }`}
          >
            관리자 관제
            {pendingCount > 0 && (
              <span
                className={`ml-1.5 font-mono tabular-nums text-xs ${
                  mode === 'admin' ? 'text-[#E8C96B]' : 'text-[#B88A1E]'
                }`}
              >
                ({pendingCount})
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
};
