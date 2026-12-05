import React, { useEffect, useState } from 'react';
import { Archive, Clock, RefreshCw, X, AlertCircle, Trash2, Upload } from 'lucide-react';
import { DriveBackupItem, deleteDriveBackup, fetchDriveBackups, formatAuditDateTime, getGasWebAppUrl } from '../services/gasApi';

interface AdminRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestore: (id: string, name: string) => Promise<void>;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onRefreshAuditLogs?: () => Promise<void>;
}

export const AdminRestoreModal: React.FC<AdminRestoreModalProps> = ({
  isOpen,
  onClose,
  onRestore,
  onNotify,
  onRefreshAuditLogs,
}) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [backups, setBackups] = useState<DriveBackupItem[]>([]);
  const [error, setError] = useState<string | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadBackups = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const res = await fetchDriveBackups();
      if (res.ok) {
        setBackups(res.backups);
        if (res.backups.length > 0) {
          setSelectedId(res.backups[0].id);
        }
      } else {
        setError(res.error || '백업 목록을 불러오지 못했습니다.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '백업 목록 조회 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void loadBackups();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const gasUrl = getGasWebAppUrl();

  const handleExecuteRestore = async (id: string, name: string) => {
    if (!window.confirm(`[${name}] 백업 스냅샷으로 데이터를 복원하시겠습니까?\n현재 시트의 데이터가 선택한 백업 시점의 상태로 덮어쓰여집니다.`)) {
      return;
    }

    setRestoringId(id);
    try {
      await onRestore(id, name);
      if (onRefreshAuditLogs) await onRefreshAuditLogs();
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '복원에 실패했습니다.');
    } finally {
      setRestoringId(null);
    }
  };

  const handleDeleteBackup = async (b: DriveBackupItem) => {
    if (!window.confirm(`[${b.name}] 백업 스냅샷을 삭제하시겠습니까?\n구글 드라이브 휴지통으로 이동되며 복구할 수 없습니다.`)) {
      return;
    }

    setDeletingId(b.id);
    try {
      const res = await deleteDriveBackup(b.id, b.name, '관리자');
      if (res.ok) {
        const nextList = res.backups || backups.filter((item) => item.id !== b.id);
        setBackups(nextList);
        if (selectedId === b.id) {
          setSelectedId(nextList.length > 0 ? nextList[0].id : null);
        }
        if (onRefreshAuditLogs) {
          await onRefreshAuditLogs();
        }
        onNotify('success', `구글 드라이브 백업 파일(${b.name})이 삭제되었습니다.`);
      } else {
        onNotify('error', res.error || '백업 파일 삭제에 실패했습니다.');
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : '백업 파일 삭제 중 오류가 발생했습니다.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="restore-modal-title"
        className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F2342] text-white">
              <Archive className="h-4.5 w-4.5 text-[#E8C96B]" />
            </div>
            <div>
              <h2 id="restore-modal-title" className="text-base font-bold text-[#0F2342]">
                구글 드라이브 백업 스냅샷 관리 및 복원
              </h2>
              <p className="text-xs text-slate-500">
                내 드라이브 &gt; 쌤PC &gt; 쌤PC 백업 폴더
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {!gasUrl ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-amber-900">
              <AlertCircle className="mx-auto h-8 w-8 text-amber-600 mb-2" />
              <p className="font-bold text-sm">Google Apps Script 웹 앱 URL이 설정되지 않았습니다.</p>
              <p className="mt-1 text-xs text-amber-800">
                상단 우측 [GAS API 설정] 버튼을 눌러 웹 앱 URL을 먼저 연결해 주세요.
              </p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
              <AlertCircle className="mx-auto h-8 w-8 text-red-500 mb-2" />
              <p className="font-bold text-sm">백업 목록 조회 실패</p>
              <p className="mt-1 text-xs">{error}</p>
              <button
                type="button"
                onClick={() => void loadBackups()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                다시 시도
              </button>
            </div>
          ) : loading ? (
            <div className="space-y-3 py-8">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : backups.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
              <Archive className="mx-auto h-10 w-10 text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-700">저장된 백업 스냅샷이 없습니다.</p>
              <p className="mt-1 text-xs text-slate-500">
                관리자 화면 상단의 [백업] 버튼을 눌러 첫 드라이브 스냅샷을 생성해 보세요.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>백업 스냅샷 목록 ({backups.length}개) — 각 항목에서 복원 또는 삭제를 수행할 수 있습니다.</span>
                <button
                  type="button"
                  onClick={() => void loadBackups()}
                  className="inline-flex items-center gap-1 font-semibold text-[#0F2342] hover:underline"
                >
                  <RefreshCw className="h-3 w-3" />
                  새로고침
                </button>
              </div>

              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {backups.map((b) => {
                  const isSelected = selectedId === b.id;
                  const isAuto = b.type === '자동백업';
                  const isRestoring = restoringId === b.id;
                  const isDeleting = deletingId === b.id;
                  return (
                    <div
                      key={b.id}
                      onClick={() => setSelectedId(b.id)}
                      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border p-4 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#0F2342] bg-[#0F2342]/5 shadow-xs ring-1 ring-[#0F2342]/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <input
                          type="radio"
                          name="backup-select"
                          checked={isSelected}
                          onChange={() => setSelectedId(b.id)}
                          className="h-4 w-4 text-[#0F2342] focus:ring-[#0F2342]"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {b.name}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                isAuto
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {b.type}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 font-mono">
                            <Clock className="h-3 w-3 text-slate-400" />
                            <span>{formatAuditDateTime(b.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          disabled={isRestoring || isDeleting}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleExecuteRestore(b.id, b.name);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F2342] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#17335E] disabled:opacity-50 whitespace-nowrap"
                        >
                          <Upload className="h-3 w-3 text-[#E8C96B]" />
                          {isRestoring ? '복원중...' : '복원'}
                        </button>

                        <button
                          type="button"
                          disabled={isRestoring || isDeleting}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteBackup(b);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap"
                          title="구글 드라이브 백업 파일 삭제"
                        >
                          <Trash2 className="h-3 w-3" />
                          {isDeleting ? '삭제중...' : '삭제'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
          <span className="text-xs text-slate-500">
            {selectedId ? '선택한 백업을 하단 버튼으로 즉시 복원할 수 있습니다.' : '백업을 선택해 주세요.'}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              닫기
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedId) {
                  const target = backups.find((b) => b.id === selectedId);
                  if (target) void handleExecuteRestore(target.id, target.name);
                }
              }}
              disabled={!selectedId || backups.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2342] px-4 py-2 text-xs font-semibold text-white hover:bg-[#17335E] disabled:opacity-50"
            >
              선택한 백업 복원
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
