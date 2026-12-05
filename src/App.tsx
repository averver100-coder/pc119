import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, X } from 'lucide-react';
import { AppMode, Header } from './components/Header';
import { TeacherReportView } from './components/TeacherReportView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { GasSettingsModal } from './components/GasSettingsModal';
import { AdminPinModal } from './components/AdminPinModal';
import { OnboardingModal } from './components/OnboardingModal';
import { TeacherInfo } from './data/teacherMap';
import {
  appendAuditLog,
  applyBackupSnapshotToLocal,
  createDriveSnapshot,
  createTicket,
  deleteSymptom,
  deleteTicket,
  exportTicketsToCsv,
  fetchAuditLogs,
  fetchTeachersFromSheet,
  fetchTickets,
  getGasWebAppUrl,
  getInitialAuditLogs,
  getInitialSymptoms,
  getInitialTeachers,
  getInitialVacationSettings,
  saveSymptom,
  saveVacationSettings,
  updateTicketStatus,
} from './services/gasApi';
import {
  AuditLogEntry,
  CreateTicketInput,
  RecognitionSource,
  RepairTicket,
  SaveSymptomInput,
  SymptomItem,
  TicketStatus,
  VacationSettings,
} from './types/ticket';
import {
  clearTeacherIdentity,
  findTeacherByCode,
  hasSavedUserProfile,
  resolveInitialTeacher,
  saveTeacherIdentity,
} from './utils/teacherRecognition';

const ADMIN_SESSION_KEY = 'pc119_admin_unlocked_v1';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function App() {
  const initialRoster = useMemo(() => getInitialTeachers(), []);
  const initialRecognition = useMemo(
    () => resolveInitialTeacher(initialRoster.teachers),
    [initialRoster.teachers]
  );

  const [mode, setMode] = useState<AppMode>('teacher');
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(false);

  const [teachers, setTeachers] = useState<TeacherInfo[]>(initialRoster.teachers);
  const [teacherSource, setTeacherSource] = useState<'gas' | 'cache' | 'static'>(
    initialRoster.source
  );
  const [syncingTeachers, setSyncingTeachers] = useState<boolean>(false);

  const [teacher, setTeacher] = useState<TeacherInfo | null>(
    initialRecognition.teacher
  );
  const [recognitionSource, setRecognitionSource] =
    useState<RecognitionSource | null>(initialRecognition.source);
  const [isFirstVisitOnboarding, setIsFirstVisitOnboarding] = useState<boolean>(
    () => !hasSavedUserProfile()
  );
  const [onboardingModalOpen, setOnboardingModalOpen] = useState<boolean>(
    () => !hasSavedUserProfile()
  );

  const [symptoms, setSymptoms] = useState<SymptomItem[]>(() => getInitialSymptoms());
  const [vacation, setVacation] = useState<VacationSettings>(() =>
    getInitialVacationSettings()
  );
  const [tickets, setTickets] = useState<RepairTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() =>
    getInitialAuditLogs()
  );
  const [auditLogsLoading, setAuditLogsLoading] = useState<boolean>(false);
  const [auditLogsError, setAuditLogsError] = useState<string | undefined>(
    undefined
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [apiMode, setApiMode] = useState<'gas' | 'local'>('local');
  const [apiError, setApiError] = useState<string | undefined>(undefined);
  const [gasSettingsOpen, setGasSettingsOpen] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [bookmarkDismissed, setBookmarkDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ssampc_bookmark_dismissed') === 'true';
    } catch {
      return false;
    }
  });

  const isStandalone = useMemo(() => {
    try {
      return window.matchMedia('(display-mode: standalone)').matches;
    } catch {
      return false;
    }
  }, []);

  const showBookmarkBanner = !isStandalone && !bookmarkDismissed;

  // PC 설치 창 (standalone 모드) 해상도 최적화 (1200x860)
  useEffect(() => {
    const isDesktop = !/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isStandalone && isDesktop) {
      try {
        window.resizeTo(1200, 860);
      } catch {
        // Ignore if blocked by browser window manager
      }
    }
  }, [isStandalone]);

  const handleDismissBookmark = () => {
    setBookmarkDismissed(true);
    try {
      localStorage.setItem('ssampc_bookmark_dismissed', 'true');
    } catch {
      // Ignore
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('success', '현재 접속 주소가 복사되었습니다. (Ctrl+D로 북마크하세요)');
    } catch {
      showToast('error', '주소 복사에 실패했습니다.');
    }
  };

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const syncTeacherIdentityWithList = useCallback((nextList: TeacherInfo[]) => {
    setTeacher((current) => {
      if (current) {
        const updated = findTeacherByCode(current.code, nextList);
        return updated || current;
      }
      const resolved = resolveInitialTeacher(nextList);
      if (resolved.teacher) {
        setRecognitionSource(resolved.source);
        return resolved.teacher;
      }
      return null;
    });
  }, []);

  const syncTeachersFromGas = useCallback(
    async (options?: { silent?: boolean; overrideUrl?: string }) => {
      const silent = Boolean(options?.silent);
      setSyncingTeachers(true);
      try {
        const result = await fetchTeachersFromSheet(options?.overrideUrl);
        setTeachers(result.teachers);
        setTeacherSource(result.source);

        if (result.ok) {
          syncTeacherIdentityWithList(result.teachers);
          const msg = `교원 명단 ${result.teachers.length}명이 동기화되었습니다`;
          if (!silent) {
            showToast('success', msg);
          }
          return { ok: true, count: result.teachers.length, message: msg };
        }

        const errMsg =
          result.error ||
          '교원 명단 시트를 불러오지 못했습니다. GAS URL 설정을 확인해 주세요.';
        if (!silent) {
          showToast('error', errMsg);
        }
        return { ok: false, count: result.teachers.length, message: errMsg };
      } finally {
        setSyncingTeachers(false);
      }
    },
    [showToast, syncTeacherIdentityWithList]
  );

  // Background silent sync of '교원명단' sheet on initial app mount (zero render delay)
  useEffect(() => {
    if (getGasWebAppUrl()) {
      void syncTeachersFromGas({ silent: true });
    }
  }, [syncTeachersFromGas]);

  const recordAuditLog = useCallback(
    async (actor: string, event: string, detail: string) => {
      const res = await appendAuditLog({ actor, event, detail });
      setAuditLogs(res.logs);
    },
    []
  );

  const loadAuditLogs = useCallback(async () => {
    setAuditLogsLoading(true);
    try {
      const res = await fetchAuditLogs();
      setAuditLogs(res.auditLogs);
      setAuditLogsError(res.error);
    } finally {
      setAuditLogsLoading(false);
    }
  }, []);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchTickets();
      setTickets(result.tickets);
      if (result.symptoms) {
        setSymptoms(result.symptoms);
      }
      if (result.vacation) {
        setVacation(result.vacation);
      }
      if (result.auditLogs) {
        setAuditLogs(result.auditLogs);
      }
      setApiMode(result.mode);
      setApiError(result.error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleGasSettingsSaved = useCallback(async () => {
    await loadTickets();
    if (getGasWebAppUrl()) {
      await syncTeachersFromGas({ silent: false });
    }
  }, [loadTickets, syncTeachersFromGas]);

  const handleFooterLockClick = () => {
    if (mode === 'admin') return;
    if (adminUnlocked) {
      setMode('admin');
      return;
    }
    setPinModalOpen(true);
  };

  const handlePinAuthSuccess = () => {
    setAdminUnlocked(true);
    setPinModalOpen(false);
    setMode('admin');
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } catch {
      // Ignore
    }
  };

  const handleLockAdmin = () => {
    setAdminUnlocked(false);
    setMode('teacher');
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore
    }
  };

  const handleSelectTeacher = (selected: TeacherInfo) => {
    saveTeacherIdentity(selected);
    setTeacher(selected);
    setRecognitionSource('manual');
    setIsFirstVisitOnboarding(false);
    setOnboardingModalOpen(false);
  };

  const handleResetTeacher = () => {
    clearTeacherIdentity();
    setTeacher(null);
    setRecognitionSource(null);
    setIsFirstVisitOnboarding(true);
    setOnboardingModalOpen(true);
  };

  const handleSubmitTicket = async (input: CreateTicketInput) => {
    const result = await createTicket(input);
    setTickets((prev) => [result.ticket, ...prev]);
    setApiMode(result.mode);
    void recordAuditLog(
      `${input.teacherName} (${input.department || '미지정'})`,
      '점검 요청 접수',
      `[${result.ticket.id}] ${input.symptom}`
    );
    return {
      ticket: result.ticket,
      warning: result.warning,
    };
  };

  const handleUpdateTicket = async (
    id: string,
    status: TicketStatus,
    adminNote: string
  ) => {
    const cleanedNote = adminNote.trim();
    const targetTicket = tickets.find((t) => t.id === id);
    const res = await updateTicketStatus(id, status, cleanedNote);
    setTickets((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              adminNote: cleanedNote,
            }
          : t
      )
    );
    const statusLabel =
      status === 'pending'
        ? '대기'
        : status === 'in_progress'
        ? '접수(처리중)'
        : '완료';
    void recordAuditLog(
      '관리자',
      '처리 상태 변경',
      `[${id}] ${
        targetTicket ? `${targetTicket.teacherName} 선생님 · ` : ''
      }${statusLabel}${cleanedNote ? ` · 메모: ${cleanedNote}` : ''}`
    );
    if (!res.ok && res.error) {
      setApiError(`GAS 상태 동기화 오류: ${res.error}`);
    } else if (status === 'in_progress' && cleanedNote) {
      showToast('success', `방문 안내 저장됨 · "${cleanedNote}"`);
    } else if (status === 'resolved') {
      showToast('success', '점검 요청 건이 완료 처리되었습니다');
    }
  };

  const handleDeleteTicket = async (id: string) => {
    const targetTicket = tickets.find((t) => t.id === id);
    const res = await deleteTicket(id);
    setTickets((prev) => prev.filter((t) => t.id !== id));
    void recordAuditLog(
      '관리자',
      '점검 요청 삭제',
      `[${id}] ${
        targetTicket
          ? `${targetTicket.teacherName} 선생님 (${targetTicket.symptom})`
          : '요청 건 삭제'
      }`
    );
    if (!res.ok && res.error) {
      setApiError(`GAS 삭제 동기화 오류: ${res.error}`);
    }
  };

  const handleSaveSymptom = async (input: SaveSymptomInput) => {
    const res = await saveSymptom(input);
    setSymptoms(res.symptoms);
    if (res.ok) {
      const isEdit = Boolean(input.id);
      void recordAuditLog(
        '관리자',
        isEdit ? '증상 항목 수정' : '증상 항목 추가',
        `"${input.title.trim()}" (순서 ${input.order}, 상태 ${
          input.active === 'Y' ? '사용' : '숨김'
        })`
      );
      showToast(
        'success',
        isEdit
          ? `"${input.title.trim()}" 증상 항목이 저장되었습니다`
          : `"${input.title.trim()}" 새 증상이 추가되었습니다`
      );
      return { ok: true };
    }
    showToast('error', res.error || '증상 항목 저장에 실패했습니다.');
    return { ok: false };
  };

  const handleDeleteSymptom = async (id: string) => {
    const targetSymptom = symptoms.find((s) => s.id === id);
    const res = await deleteSymptom(id);
    setSymptoms(res.symptoms);
    if (res.ok) {
      void recordAuditLog(
        '관리자',
        '증상 항목 삭제',
        targetSymptom ? `"${targetSymptom.title}" (${id})` : id
      );
      showToast('success', '증상 항목이 삭제되었습니다');
      return { ok: true };
    }
    showToast('error', res.error || '증상 항목 삭제에 실패했습니다.');
    return { ok: false };
  };

  const handleSaveVacation = async (next: VacationSettings) => {
    const res = await saveVacationSettings(next);
    setVacation(res.vacation);
    if (res.ok) {
      void recordAuditLog(
        '관리자',
        '부재중 설정 변경',
        `${res.vacation.active ? '활성화' : '해제'} · ${res.vacation.title}`
      );
      showToast(
        'success',
        res.vacation.active
          ? '부재중 자동 안내 모드가 활성화되었습니다'
          : '부재중 자동 안내 모드가 해제되었습니다'
      );
      return { ok: true };
    }
    showToast('error', res.error || '부재중 안내 설정 저장에 실패했습니다.');
    return { ok: false };
  };

  const handleExportCsv = (filteredTickets: RepairTicket[]) => {
    exportTicketsToCsv(filteredTickets);
    void recordAuditLog(
      '관리자',
      '수동 백업',
      `CSV 내보내기 (${filteredTickets.length}건)`
    );
  };

  const handleManualBackup = async () => {
    const res = await createDriveSnapshot('관리자');
    if (res.ok) {
      if (res.auditLogs) {
        setAuditLogs(res.auditLogs);
      }
      await loadAuditLogs();
      showToast(
        'success',
        `구글 드라이브(쌤PC 백업 폴더)에 영구 스냅샷(${res.name})이 저장되었습니다.`
      );
      return;
    }
    showToast(
      'error',
      res.error || '구글 드라이브 스냅샷 백업 생성에 실패했습니다.'
    );
  };

  const handleManualRestore = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const restored = applyBackupSnapshotToLocal(parsed);
      if (restored.tickets) {
        setTickets(restored.tickets);
      }
      if (restored.symptoms) {
        setSymptoms(restored.symptoms);
        if (restored.symptoms.length > 0 && getGasWebAppUrl()) {
          await saveSymptom({
            id: restored.symptoms[0].id,
            order: restored.symptoms[0].order,
            title: restored.symptoms[0].title,
            subtitle: restored.symptoms[0].subtitle,
            icon: restored.symptoms[0].icon,
            color: restored.symptoms[0].color,
            active: restored.symptoms[0].active,
          });
        }
      }
      if (restored.vacation) {
        setVacation(restored.vacation);
        if (getGasWebAppUrl()) {
          await saveVacationSettings(restored.vacation);
        }
      }
      void recordAuditLog(
        '관리자',
        '수동 복원',
        `백업 파일 복원 (${file.name} · 요청 ${
          restored.tickets?.length ?? 0
        }건, 증상 ${restored.symptoms?.length ?? 0}개)`
      );
      showToast('success', `백업 파일(${file.name})에서 복원이 완료되었습니다`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : '백업 파일 복원에 실패했습니다.'
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900 max-w-full overflow-x-hidden">
      <Header
        mode={mode}
        teacherName={teacher?.name}
        onChangeTeacher={handleResetTeacher}
        onExitAdmin={() => setMode('teacher')}
        onLockAdmin={handleLockAdmin}
      />

      {showBookmarkBanner && (
        <aside aria-label="북마크 안내" className="bg-amber-50 border-b border-amber-200/80 px-4 py-2.5 sm:px-6 shadow-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 text-xs sm:text-sm text-amber-900">
            <div className="flex items-center gap-2 font-medium">
              <span className="text-base">📌</span>
              <span>자주 쓰실 수 있도록 키보드 <strong className="font-bold underline decoration-amber-400 underline-offset-2">[Ctrl + D]</strong>를 눌러 북마크에 추가해 두세요!</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1 font-semibold text-white shadow-sm hover:bg-amber-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                주소 복사
              </button>
              <button
                type="button"
                onClick={handleDismissBookmark}
                aria-label="배너 닫기"
                className="inline-flex items-center justify-center rounded-md p-1 text-amber-700 hover:bg-amber-200/60 hover:text-amber-900 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      )}

      <main className="flex-1">
        {mode === 'admin' && adminUnlocked ? (
          <AdminDashboardView
            teachers={teachers}
            teacherSource={teacherSource}
            syncingTeachers={syncingTeachers}
            onSyncTeachers={() => syncTeachersFromGas({ silent: false })}
            symptoms={symptoms}
            onSaveSymptom={handleSaveSymptom}
            onDeleteSymptom={handleDeleteSymptom}
            vacation={vacation}
            onSaveVacation={handleSaveVacation}
            tickets={tickets}
            loading={loading}
            apiMode={apiMode}
            apiError={apiError}
            onRefresh={loadTickets}
            onUpdateTicket={handleUpdateTicket}
            onDeleteTicket={handleDeleteTicket}
            onOpenGasSettings={() => setGasSettingsOpen(true)}
            auditLogs={auditLogs}
            auditLogsLoading={auditLogsLoading}
            auditLogsError={auditLogsError}
            onRefreshAuditLogs={loadAuditLogs}
            onExportCsv={handleExportCsv}
            onManualBackup={handleManualBackup}
            onManualRestore={handleManualRestore}
          />
        ) : (
          <TeacherReportView
            teachers={teachers}
            teacher={teacher}
            recognitionSource={recognitionSource}
            onSelectTeacher={handleSelectTeacher}
            symptoms={symptoms}
            vacation={vacation}
            tickets={tickets}
            loading={loading}
            onRefresh={loadTickets}
            onSubmitTicket={handleSubmitTicket}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-center gap-1.5 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <span className="font-medium text-slate-500">
            Copyright 2026 버버&amp;싱글라이더
          </span>
          <button
            type="button"
            onClick={handleFooterLockClick}
            aria-label="관리자 관제 진입"
            title="관리자 관제"
            className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-300 transition-colors hover:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2342]"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>
        </div>
      </footer>

      <OnboardingModal
        isOpen={mode === 'teacher' && onboardingModalOpen}
        isFirstVisit={isFirstVisitOnboarding}
        teachers={teachers}
        currentTeacher={teacher}
        onComplete={(selected) => {
          handleSelectTeacher(selected);
          showToast('success', `${selected.name} 선생님으로 등록되었습니다`);
        }}
        onClose={() => setOnboardingModalOpen(false)}
      />

      <AdminPinModal
        isOpen={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        onSuccess={handlePinAuthSuccess}
      />

      <GasSettingsModal
        isOpen={gasSettingsOpen}
        onClose={() => setGasSettingsOpen(false)}
        onSaved={() => void handleGasSettingsSaved()}
        teacherCount={teachers.length}
        teacherSource={teacherSource}
        syncingTeachers={syncingTeachers}
        onSyncTeachers={(overrideUrl) =>
          syncTeachersFromGas({ silent: false, overrideUrl })
        }
        onNotify={showToast}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm"
        >
          <div
            className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-xs font-semibold shadow-lg ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-white text-slate-900'
                : 'border-red-200 bg-white text-red-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="알림 닫기"
              className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
