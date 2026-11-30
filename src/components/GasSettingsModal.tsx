import React, { useState } from 'react';
import { Check, Copy, Link2, RefreshCw, Shield, Users, X } from 'lucide-react';
import {
  DEFAULT_ADMIN_PIN,
  getAdminPin,
  getGasWebAppUrl,
  setAdminPin,
  setGasWebAppUrl,
  testGasConnection,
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
}

export const GasSettingsModal: React.FC<GasSettingsModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  teacherCount,
  teacherSource,
  syncingTeachers,
  onSyncTeachers,
}) => {
  const [url, setUrl] = useState(() => getGasWebAppUrl());
  const [pin, setPin] = useState(() => getAdminPin());
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [syncMessage, setSyncMessage] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [showCode, setShowCode] = useState(false);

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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setGasWebAppUrl(url);
    setAdminPin(pin || DEFAULT_ADMIN_PIN);
    onSaved();
    onClose();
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
              비워 두면 브라우저 로컬 저장소 모드로 동작합니다. 배포한 웹 앱 URL을 입력하면 Google 스프레드시트(신고내역 · 교원명단)와 실시간 동기화됩니다.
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#B88A1E]" />
                <label
                  htmlFor="admin-pin-input"
                  className="text-sm font-semibold text-slate-800"
                >
                  관리자 관제 PIN 번호
                </label>
              </div>
              <span className="text-xs text-slate-500">기본값: {DEFAULT_ADMIN_PIN}</span>
            </div>
            <input
              id="admin-pin-input"
              type="text"
              inputMode="numeric"
              maxLength={12}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="관리자 PIN 입력"
              className="mt-2 w-full sm:w-56 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-mono tracking-wider text-slate-900 focus:border-[#0F2342] focus:outline-none focus:ring-2 focus:ring-[#0F2342]/15"
            />
          </div>

          <div className="border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">
                  Google Apps Script 백엔드 코드 (Code.gs)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  신고내역(7열: 접수ID·접수일시·교원명·교무실·증상·상태·방문안내메모) 및 교원명단(3열: 코드·성명·교무실) 자동 초기화가 포함되어 있습니다.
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
              className="rounded-lg bg-[#0F2342] px-5 py-2 text-sm font-semibold text-white hover:bg-[#17335E]"
            >
              설정 저장
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
