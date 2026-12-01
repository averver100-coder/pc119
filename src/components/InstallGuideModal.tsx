import React from 'react';
import { MonitorDown, PlusSquare, Share, X } from 'lucide-react';

interface InstallGuideModalProps {
  isOpen: boolean;
  mode: 'ios' | 'desktop' | 'installed';
  onClose: () => void;
}

export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  isOpen,
  mode,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-0.5 shadow-xs">
              <img
                src="/logo.png"
                alt="PC119 방패 로고"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2
                id="pwa-install-guide-title"
                className="text-base font-bold text-[#0F2342]"
              >
                {mode === 'ios'
                  ? '아이폰 · 아이패드 앱 설치'
                  : mode === 'installed'
                  ? 'PC119 앱 실행 중'
                  : 'PC119 앱 설치 안내'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                PC119 교원 PC 점검 요청
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="안내 닫기"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode === 'ios' ? (
          <ol className="mt-5 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-700">
            <li className="flex items-start gap-2.5">
              <span className="font-mono font-bold text-[#B88A1E] tabular-nums">
                01.
              </span>
              <span className="flex-1">
                Safari 화면 하단의{' '}
                <strong className="inline-flex items-center gap-1 font-bold text-[#0F2342]">
                  공유 버튼
                  <Share className="inline h-3.5 w-3.5" aria-hidden="true" />
                  (□↑)
                </strong>
                을 눌러주세요.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono font-bold text-[#B88A1E] tabular-nums">
                02.
              </span>
              <span className="flex-1">
                메뉴를 아래로 내려{' '}
                <strong className="inline-flex items-center gap-1 font-bold text-[#0F2342]">
                  <PlusSquare className="inline h-3.5 w-3.5" aria-hidden="true" />
                  홈 화면에 추가
                </strong>
                를 선택해 주세요.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-mono font-bold text-[#B88A1E] tabular-nums">
                03.
              </span>
              <span className="flex-1">
                우측 상단 <strong className="font-bold text-[#0F2342]">추가</strong>를
                누르면 홈 화면에 방패 로고 앱이 생성됩니다.
              </span>
            </li>
          </ol>
        ) : mode === 'installed' ? (
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-950">
            이미 <strong>PC119 앱</strong>으로 설치되어 독립 창 모드로 실행 중입니다. 바탕화면 또는 홈 화면 아이콘으로 언제든 바로 접속할 수 있습니다.
          </div>
        ) : (
          <div className="mt-5 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-700">
            <div className="flex items-start gap-2.5">
              <MonitorDown
                className="mt-0.5 h-4 w-4 shrink-0 text-[#0F2342]"
                aria-hidden="true"
              />
              <p>
                브라우저 주소창 우측 끝의{' '}
                <strong className="font-bold text-[#0F2342]">앱 설치 아이콘</strong>
                (모니터·화살표 모양)을 클릭해 바탕화면에 바로 설치할 수 있습니다.
              </p>
            </div>
            <p className="text-[11px] text-slate-500">
              설치 아이콘이 보이지 않는 경우, 크롬·엣지 우측 상단 메뉴(⋮) →{' '}
              <strong className="text-slate-700">전송, 저장 및 공유 → 앱으로 설치</strong>{' '}
              (또는 이미 설치된 경우 바탕화면의 PC119 아이콘 확인)를 이용해 주세요.
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-lg bg-[#0F2342] py-2.5 text-xs font-semibold text-white hover:bg-[#17335E]"
        >
          확인
        </button>
      </div>
    </div>
  );
};
