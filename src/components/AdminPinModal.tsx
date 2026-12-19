import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
} from 'lucide-react';
import { verifyAdminPin } from '../services/gasApi';

const PIN_FAIL_COUNT_KEY = 'ssampc_pin_fail_count';
const PIN_LOCK_UNTIL_KEY = 'ssampc_pin_lock_until';
const MAX_PIN_ATTEMPTS = 5;
const LOCK_DURATION_MS = 3 * 60 * 1000; // 3분 (180초)
const PIN_LENGTH = 6;

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function readFailCount(): number {
  try {
    const raw = localStorage.getItem(PIN_FAIL_COUNT_KEY);
    const parsed = Number.parseInt(raw || '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeFailCount(count: number): void {
  try {
    if (count <= 0) {
      localStorage.removeItem(PIN_FAIL_COUNT_KEY);
    } else {
      localStorage.setItem(PIN_FAIL_COUNT_KEY, String(count));
    }
  } catch {
    // Ignore storage errors
  }
}

function readLockUntil(): number {
  try {
    const raw = localStorage.getItem(PIN_LOCK_UNTIL_KEY);
    const parsed = Number.parseInt(raw || '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeLockUntil(timestamp: number): void {
  try {
    if (timestamp <= 0) {
      localStorage.removeItem(PIN_LOCK_UNTIL_KEY);
    } else {
      localStorage.setItem(PIN_LOCK_UNTIL_KEY, String(timestamp));
    }
  } catch {
    // Ignore storage errors
  }
}

function clearPinLockState(): void {
  try {
    localStorage.removeItem(PIN_FAIL_COUNT_KEY);
    localStorage.removeItem(PIN_LOCK_UNTIL_KEY);
  } catch {
    // Ignore storage errors
  }
}

function formatCountdown(remainingSeconds: number): string {
  const safe = Math.max(0, Math.ceil(remainingSeconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [logoSrc, setLogoSrc] = useState('/assets/aistudio/PC119_40697b95.png');
  const [logoFailed, setLogoFailed] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const verifyingRef = useRef(false);

  const isLocked = remainingSeconds > 0;

  const focusInput = useCallback(() => {
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, []);

  // Synchronize persisted lock state when modal opens
  useEffect(() => {
    if (!isOpen) return;

    setPinInput('');
    setShowPin(false);
    setVerifying(false);
    verifyingRef.current = false;

    const lockUntil = readLockUntil();
    const diffMs = lockUntil - Date.now();
    if (diffMs > 0) {
      setRemainingSeconds(Math.ceil(diffMs / 1000));
      setPinError('');
    } else {
      if (lockUntil > 0) {
        clearPinLockState();
      }
      setRemainingSeconds(0);
      setPinError('');
      focusInput();
    }
  }, [isOpen, focusInput]);

  // Countdown timer for 3-minute lockout
  useEffect(() => {
    if (!isOpen || !isLocked) return;

    const tick = () => {
      const lockUntil = readLockUntil();
      const diffMs = lockUntil - Date.now();
      if (diffMs <= 0) {
        clearPinLockState();
        setRemainingSeconds(0);
        setPinError('');
        focusInput();
      } else {
        setRemainingSeconds(Math.ceil(diffMs / 1000));
      }
    };

    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [isOpen, isLocked, focusInput]);

  // Close with Escape key when not verifying
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !verifyingRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleLogoError = () => {
    if (logoSrc !== '/logo.png') {
      setLogoSrc('/logo.png');
    } else {
      setLogoFailed(true);
    }
  };

  const executeVerify = useCallback(
    async (candidatePin: string) => {
      const cleaned = candidatePin.replace(/\D/g, '').trim();
      if (!cleaned || verifyingRef.current) return;

      // Re-check persisted lock state right before calling backend
      const lockUntil = readLockUntil();
      const diffMs = lockUntil - Date.now();
      if (diffMs > 0) {
        setRemainingSeconds(Math.ceil(diffMs / 1000));
        setPinInput('');
        return;
      }

      verifyingRef.current = true;
      setVerifying(true);
      setPinError('');

      try {
        const result = await verifyAdminPin(cleaned);
        if (result.valid) {
          clearPinLockState();
          setRemainingSeconds(0);
          setPinInput('');
          setPinError('');
          onSuccess();
          return;
        }

        const nextFailCount = readFailCount() + 1;
        writeFailCount(nextFailCount);
        setPinInput('');

        if (nextFailCount >= MAX_PIN_ATTEMPTS) {
          const until = Date.now() + LOCK_DURATION_MS;
          writeLockUntil(until);
          setRemainingSeconds(Math.ceil(LOCK_DURATION_MS / 1000));
          setPinError('');
        } else {
          setPinError(
            `PIN이 일치하지 않습니다. (${nextFailCount}/${MAX_PIN_ATTEMPTS}회 실패)`
          );
        }
      } catch {
        setPinInput('');
        setPinError('인증 확인 중 오류가 발생했습니다. 다시 시도해 주세요.');
      } finally {
        verifyingRef.current = false;
        setVerifying(false);
        if (readLockUntil() <= Date.now()) {
          focusInput();
        }
      }
    },
    [onSuccess, focusInput]
  );

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (verifyingRef.current || isLocked) return;
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setPinInput(digitsOnly);
    if (pinError) {
      setPinError('');
    }
    if (digitsOnly.length === PIN_LENGTH) {
      void executeVerify(digitsOnly);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingRef.current || isLocked || !pinInput.trim()) return;
    void executeVerify(pinInput);
  };

  if (!isOpen) return null;

  const displayedError = isLocked
    ? `입력 횟수를 초과했습니다. ${formatCountdown(remainingSeconds)} 후 다시 시도해 주세요.`
    : pinError;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-gradient-to-b from-[#0B1220] via-[#0D1526] to-[#0F172A] px-4 py-8 text-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-modal-title"
    >
      <div className="flex w-full max-w-md flex-col items-center">
        {/* Top Brand Header */}
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="flex items-center justify-center gap-3">
            {!logoFailed ? (
              <img
                src={logoSrc}
                alt="상일미디어고등학교 쌤PC 로고"
                referrerPolicy="no-referrer"
                onError={handleLogoError}
                className="h-11 w-11 aspect-square object-contain shrink-0"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 text-sm font-extrabold text-amber-400 shrink-0">
                PC
              </div>
            )}
            <span className="text-3xl font-extrabold tracking-tight text-white">
              쌤<span className="text-amber-400">PC</span>
            </span>
          </div>
          <p className="mt-2.5 text-sm font-medium text-slate-400">
            교내 교사용 PC 점검·수리 통합 관리
          </p>
        </div>

        {/* Center Dark Navy Auth Card */}
        <div className="w-full rounded-2xl border border-slate-700/60 bg-[#131C2E]/90 p-7 sm:p-8 shadow-2xl backdrop-blur-md">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/10 text-amber-400">
              <Lock className="h-6 w-6" aria-hidden="true" />
            </div>

            <h2
              id="admin-pin-modal-title"
              className="mt-5 text-xl font-bold tracking-tight text-white"
            >
              쌤PC 관리자 확인
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              쌤PC 관리 화면 진입을 위해 관리자 PIN 6자리를 입력해 주세요.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="admin-pin-modal-input"
                className="block text-xs font-semibold text-slate-300"
              >
                관리자 PIN 번호 (6자리)
              </label>

              <div className="relative mt-2">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={inputRef}
                  id="admin-pin-modal-input"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={PIN_LENGTH}
                  value={pinInput}
                  disabled={verifying || isLocked}
                  onChange={handlePinChange}
                  placeholder="••••••"
                  autoFocus
                  className="w-full rounded-xl border border-slate-700/80 bg-[#0B1220]/80 py-3 pl-11 pr-11 text-center font-mono text-lg tracking-[0.4em] text-white placeholder:text-slate-600 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20 disabled:cursor-not-allowed disabled:opacity-55 tabular-nums"
                />
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'PIN 숨기기' : 'PIN 보기'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  {showPin ? (
                    <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4.5 w-4.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {displayedError && (
                <div
                  role="alert"
                  className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 tabular-nums"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{displayedError}</span>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={verifying || isLocked || !pinInput.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 text-sm font-semibold text-white transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              {verifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>확인 중...</span>
                </>
              ) : isLocked ? (
                <span className="font-mono tabular-nums">
                  잠금 해제까지 {formatCountdown(remainingSeconds)}
                </span>
              ) : (
                <>
                  <span>확인하고 시작하기</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Return to Teacher View */}
        <button
          type="button"
          onClick={onClose}
          disabled={verifying}
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-slate-200 disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-md px-2 py-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          교원 점검 요청 화면으로 돌아가기
        </button>
      </div>
    </div>
  );
};
