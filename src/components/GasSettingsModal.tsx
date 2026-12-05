import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Link2,
  RefreshCw,
  Shield,
  Users,
  X,
} from 'lucide-react';
import {
  getAdminPin,
  getGasWebAppUrl,
  setGasWebAppUrl,
  testGasConnection,
  updateAdminPinOnSheet,
} from '../services/gasApi';
import { GAS_SCRIPT_TEMPLATE } from '../services/gasScriptTemplate';

interface GasSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  teacherCount: number;
  teacherSource: 'gas' | 'cache' | 'static';
  syncingTeachers: boolean;
  onSyncTeachers: (overrideUrl?: string) => Promise<{
    ok: boolean;
    count: number;
    message: string;
  }>;
  onNotify?: (type: 'success' | 'error', message: string) => void;
}

export const GasSettingsModal: React.FC<GasSettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  teacherCount,
  teacherSource,
  syncingTeachers,
  onSyncTeachers,
  onNotify,
}) => {
  const [url, setUrl] = useState(() => getGasWebAppUrl());
  const [pin, setPin] = useState(() => getAdminPin());
  const [initialPin, setInitialPin] = useState(() => getAdminPin());
  const [showPin, setShowPin] = useState(false);
  const [savingPin, setSavingPin] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [pinStatus, setPinStatus] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [syncMessage, setSyncMessage] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [showCode, setShowCode] = useState(false);

  // Refresh fields from latest synced values whenever modal opens
  useEffect(() => {
    if (isOpen) {
      const latestUrl = getGasWebAppUrl();
      const latestPin = getAdminPin();
      setUrl(latestUrl);
      setPin(latestPin);
      setInitialPin(latestPin);
      setPinStatus(null);
      setTestResult(null);
      setSyncMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testGasConnection(url);
    setTestResult({ ok: result.ok, message: result.message });
    setTesting(false);
  };

  const handleSyncClick = async () => {
    setSyncMessage(null);
    const trimmed = url.trim();
    if (trimmed) {
      setGasWebAppUrl(trimmed);
    }
    const res = await onSyncTeachers(trimmed);
    setSyncMessage({ ok: res.ok, message: res.message });
  };

  const handleSavePinOnly = async () => {
    const trimmedPin = pin.trim();
    if (!trimmedPin) {
      setPinStatus({ ok: false, message: '변경할 PIN 번호를 입력해 주세요.' });
      return;
    }

    setSavingPin(true);
    setPinStatus(null);
    const trimmedUrl = url.trim();
    if (trimmedUrl) {
      setGasWebAppUrl(trimmedUrl);
    }

    try {
      const res = await updateAdminPinOnSheet(trimmedPin, trimmedUrl);
      setPinStatus({ ok: res.ok, message: res.message });
      if (res.ok) {
        setInitialPin(trimmedPin);
        onNotify?.('success', res.message);
      } else {
        onNotify?.('error', res.message);
      }
    } finally {
      setSavingPin(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAll(true);
    try {
      const trimmedUrl = url.trim();
      setGasWebAppUrl(trimmedUrl);

      const trimmedPin = pin.trim();
      if (trimmedPin && trimmedPin !== initialPin) {
        const res = await updateAdminPinOnSheet(trimmedPin, trimmedUrl);
        if (res.ok) {
          setInitialPin(trimmedPin);
          onNotify?.('success', res.message);
        } else {
          setPinStatus({ ok: false, message: res.message });
          onNotify?.('error', res.message);
        }
      }

      onSaved();
      onClose();
    } finally {
      setSavingAll(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GAS_SCRIPT_TEMPLATE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const sourceLabel =
    teacherSource === 'gas'
      ? 'Google 시트 실시간 동기화됨'
      : teacherSource === 'cache'
      ? '시트 캐시 데이터 사용 중'
      : '기본 내장 명단 사용 중';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gas-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Link2 className="h-5 w-5 text-[#0F2342]" />
            <h2 id="gas-modal-title" className="text-base font-bold text-[#0F2342]">
              Google Apps Script API 및 관리자 설정
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="설정 닫기"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-6 p-6">
          <div>
            <label
              htmlFor="gas-url-input"
              className="block text-sm font-semibold text-slate-800"
            >
              Google Apps Script 웹 앱 URL
            </label>
            <p className="mt-1 text-xs text-slate-500">
              비워 두면 브라우저 로컬 저장소 모드로 동작합니다. 배포한 웹 앱 URL을 입력하면 Google 스프레드시트(신고내역 · 교원명단 · 설정)와 실시간 동기화됩니다.
            </p>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="gas-url-input"
                type="url"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setTestResult(null);
                  setSyncMessage(null);
                }}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || !url.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-4 w-4 ${testing ? 'animate-spin' : ''}`} />
                연결 테스트
              </button>
            </div>
            {testResult && (
              <p
                className={`mt-2 text-xs font-medium ${
                  testResult.ok ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {testResult.message}
              </p>
            )}
          </div>

          <div className="border-t border-slate-100 pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#0F2342]" />
                  <h3 className="text-sm font-semibold text-slate-800">
                    교원명단 시트 실시간 연동
                  </h3>
                </div>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  현재 반영 인원 {teacherCount}명 · {sourceLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSyncClick}
                disabled={syncingTeachers || !url.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0F2342] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2342] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncingTeachers ? 'animate-spin' : ''}`}
                />
                {syncingTeachers ? '동기화 중...' : '교원명단 시트 동기화'}
              </button>
            </div>
            {syncMessage && (
              <p
                className={`mt-2 text-xs font-medium ${
                  syncMessage.ok ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {syncMessage.message}
              </p>
            )}
          </div>

          <div className="border-t border-slate-100 pt-5">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#B88A1E]" />
              <label
                htmlFor="admin-pin-input"
                className="text-sm font-semibold text-slate-800"
              >
                관리자 관제 PIN 번호
              </label>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              변경한 PIN 번호는 구글 시트 &apos;설정&apos; 탭(ADMIN_PIN)에 저장되어 모든 기기에 동일하게 적용됩니다.
            </p>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-56">
                <input
                  id="admin-pin-input"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={12}
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setPinStatus(null);
                  }}
                  placeholder="새 PIN 번호 입력"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 pr-10 text-sm font-mono tracking-wider text-slate-900 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'PIN 숨기기' : 'PIN 보기'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPin ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleSavePinOnly()}
                disabled={savingPin || !pin.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0F2342] bg-white px-4 py-2 text-xs font-semibold text-[#0F2342] hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {savingPin ? 'PIN 저장 중...' : 'PIN 변경 저장'}
              </button>
            </div>
            {pinStatus && (
              <p
                className={`mt-2 text-xs font-medium ${
                  pinStatus.ok ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {pinStatus.message}
              </p>
            )}
          </div>

          <div className="border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">
                  Google Apps Script 백엔드 코드 (Code.gs)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  신고내역(7열), 교원명단(3열), 설정(ADMIN_PIN 동기화), 증상목록(7열 CRUD), 감사로그(4열)가 모두 포함되어 있습니다.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCode((prev) => !prev)}
                  className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  {showCode ? '코드 접기' : '코드 보기'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#0F2342] hover:bg-slate-200 whitespace-nowrap"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      복사됨
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Code.gs 복사
                    </>
                  )}
                </button>
              </div>
            </div>

            {showCode && (
              <pre className="mt-3 max-h-60 overflow-auto rounded-lg bg-slate-900 p-4 text-xs font-mono leading-relaxed text-slate-100">
                <code>{GAS_SCRIPT_TEMPLATE}</code>
              </pre>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={savingAll}
              className="rounded-lg bg-[#0F2342] px-5 py-2 text-sm font-semibold text-white hover:bg-[#17335E] disabled:opacity-50"
            >
              {savingAll ? '저장 중...' : '설정 저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
