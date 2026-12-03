import React, { useState } from 'react';
import { Lock } from 'lucide-react';

export type AppMode = 'teacher' | 'admin';

interface HeaderProps {
  mode: AppMode;
  teacherName?: string | null;
  onChangeTeacher?: () => void;
  onExitAdmin: () => void;
  onLockAdmin: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  mode,
  teacherName,
  onChangeTeacher,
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
    <header className="sticky top-0 z-30 border-b border-[#0F294A]/20 bg-[#0F294A] backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onExitAdmin}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl min-w-0"
        >
          {!logoFailed ? (
            <img
              src={logoSrc}
              alt="상일미디어고등학교 쌤PC 방패 로고"
              referrerPolicy="no-referrer"
              onError={handleLogoError}
              className="h-11 w-11 sm:h-12 sm:w-12 aspect-square object-contain shrink-0"
              style={{ imageRendering: 'auto', WebkitFontSmoothing: 'antialiased' }}
            />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-xs font-extrabold text-amber-300 shrink-0">
              쌤PC
            </span>
          )}

          <div className="flex flex-col min-w-0">
            <span className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight whitespace-nowrap truncate">
              <span className="text-lg sm:text-xl font-extrabold text-amber-300">쌤PC</span> : 교원 PC 점검 요청
            </span>
            <span className="mt-0.5 text-xs font-medium text-slate-300 leading-tight whitespace-nowrap truncate">
              상일미디어고등학교 교육정보부
            </span>
          </div>
        </button>

        {mode === 'admin' ? (
          <button
            type="button"
            onClick={onLockAdmin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="관리자 잠금 및 교원 점검 요청 화면으로 복귀"
          >
            <Lock className="h-3.5 w-3.5 text-[#E8C96B]" />
            잠금
          </button>
        ) : (
          teacherName &&
          onChangeTeacher && (
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline text-xs sm:text-sm font-semibold text-slate-100 whitespace-nowrap">
                {teacherName} 선생님
              </span>
              <span className="sm:hidden text-xs font-semibold text-slate-100 whitespace-nowrap max-w-[72px] truncate">
                {teacherName}
              </span>
              <button
                type="button"
                onClick={onChangeTeacher}
                className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-white/20 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                title="등록된 선생님 이름 초기화"
              >
                이름 초기화
              </button>
            </div>
          )
        )}
      </div>
    </header>
  );
};
