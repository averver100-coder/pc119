import React, { useState } from 'react';
import { Lock } from 'lucide-react';

export type AppMode = 'teacher' | 'admin';

interface HeaderProps {
  mode: AppMode;
  onExitAdmin: () => void;
  onLockAdmin: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  mode,
  onExitAdmin,
  onLockAdmin,
}) => {
  const [logoSrc, setLogoSrc] = useState('/assets/aistudio/PC119_40697b95.png');
  const [logoFailed, setLogoFailed] = useState(false);

  const handleLogoError = () => {
    if (logoSrc !== '/logo.png') {
      setLogoSrc('/logo.png');
    } else {
      setLogoFailed(true);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onExitAdmin}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2342] rounded-xl shrink-0"
        >
          <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/90 bg-white p-0.5 shadow-xs">
            {!logoFailed ? (
              <img
                src={logoSrc}
                alt="상일미디어고등학교 PC119 방패 로고"
                referrerPolicy="no-referrer"
                onError={handleLogoError}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-[11px] font-extrabold text-[#0F2342]">
                PC119
              </span>
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <span className="text-base sm:text-lg font-bold tracking-tight text-[#0F2342] leading-tight whitespace-nowrap">
              교원 PC 고장 신고
            </span>
            <span className="mt-0.5 text-xs font-medium text-slate-500 leading-tight whitespace-nowrap">
              상일미디어고등학교 교육정보부
            </span>
          </div>
        </button>

        {mode === 'admin' && (
          <button
            type="button"
            onClick={onLockAdmin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0F2342] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2342]"
            title="관리자 잠금 및 교원 신고 화면으로 복귀"
          >
            <Lock className="h-3.5 w-3.5 text-[#B88A1E]" />
            잠금
          </button>
        )}
      </div>
    </header>
  );
};
