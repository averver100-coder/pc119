import React, { useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import {
  DEFAULT_ADMIN_PIN,
  fetchServerAdminPin,
  getAdminPin,
} from '../services/gasApi';

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [serverPin, setServerPin] = useState<string>(() => getAdminPin() || DEFAULT_ADMIN_PIN);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setPinInput('');
    setPinError('');
    setVerifying(false);
    setServerPin(getAdminPin() || DEFAULT_ADMIN_PIN);

    void fetchServerAdminPin().then((fetchedPin) => {
      if (!cancelled && fetchedPin) {
        setServerPin(fetchedPin);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedInput = String(pinInput).trim();
    if (!cleanedInput || verifying) return;

    setVerifying(true);
    setPinError('');
    try {
      const latestPin = (await fetchServerAdminPin()) || serverPin || DEFAULT_ADMIN_PIN;
      setServerPin(latestPin);

      if (String(latestPin).trim() === cleanedInput) {
        onSuccess();
      } else {
        setPinError('PIN 번호가 일치하지 않습니다.');
      }
    } catch {
      const fallbackPin = serverPin || DEFAULT_ADMIN_PIN;
      if (String(fallbackPin).trim() === cleanedInput) {
        onSuccess();
      } else {
        setPinError('PIN 번호가 일치하지 않습니다.');
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !verifying) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#0F2342]">
            <Lock className="h-4.5 w-4.5 text-[#B88A1E]" />
            <h2 id="admin-pin-modal-title" className="text-base font-bold">
              관리자 관제 인증
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={verifying}
            aria-label="인증 창 닫기"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          교육정보부 담당자 전용 관제 화면입니다. PIN 번호를 입력해 입장하세요.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-pin-modal-input"
              className="block text-xs font-semibold text-slate-700"
            >
              관리자 PIN
            </label>
            <input
              id="admin-pin-modal-input"
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="PIN 번호 입력"
              autoFocus
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono tracking-widest text-slate-900 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
            />
            {pinError && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{pinError}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={verifying}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={verifying || !pinInput.trim()}
              className="rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17335E] disabled:opacity-50"
            >
              {verifying ? 'PIN 확인 중...' : '관제 화면 열기'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
