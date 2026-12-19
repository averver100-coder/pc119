import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class RootErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || '알 수 없는 화면 오류가 발생했습니다.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('쌤PC 화면 렌더링 오류:', error, info);
  }

  handleReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-6 text-center text-slate-900">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <h1 className="text-lg font-bold text-[#0F2342]">
              화면을 불러오는 중 문제가 발생했습니다
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              캐시된 이전 파일과 충돌했을 수 있습니다. 아래 버튼을 눌러 캐시를 정리하고 다시 시도해 주세요.
            </p>
            {this.state.message && (
              <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500 break-all">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => void this.handleReload()}
              className="mt-5 w-full rounded-xl bg-[#0F2342] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#17335E]"
            >
              캐시 정리 후 새로고침
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    if (import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore registration failure in unsupported/restricted contexts
      });
    } else {
      // Unregister stale SW in dev/preview so Vite modules are never served from cache
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((reg) => reg.unregister()))
        )
        .catch(() => undefined);

      if ('caches' in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => key.startsWith('pc119-static-'))
                .map((key) => caches.delete(key))
            )
          )
          .catch(() => undefined);
      }
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);
