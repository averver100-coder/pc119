import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AppMode, Header } from './components/Header';
import { TeacherReportView } from './components/TeacherReportView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { GasSettingsModal } from './components/GasSettingsModal';
import { TeacherInfo } from './data/teacherMap';
import {
  createTicket,
  deleteTicket,
  fetchTeachersFromSheet,
  fetchTickets,
  getGasWebAppUrl,
  getInitialTeachers,
  updateTicketStatus,
} from './services/gasApi';
import {
  CreateTicketInput,
  RecognitionSource,
  RepairTicket,
  TicketStatus,
} from './types/ticket';
import {
  findTeacherByCode,
  resolveInitialTeacher,
  saveTeacherCode,
} from './utils/teacherRecognition';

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

  const [tickets, setTickets] = useState<RepairTicket[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [apiMode, setApiMode] = useState<'gas' | 'local'>('local');
  const [apiError, setApiError] = useState<string | undefined>(undefined);
  const [gasSettingsOpen, setGasSettingsOpen] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchTickets();
      setTickets(result.tickets);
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

  const handleSelectTeacher = (selected: TeacherInfo) => {
    saveTeacherCode(selected.code);
    setTeacher(selected);
    setRecognitionSource('manual');
  };

  const handleSubmitTicket = async (input: CreateTicketInput) => {
    const result = await createTicket(input);
    setTickets((prev) => [result.ticket, ...prev]);
    setApiMode(result.mode);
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
    if (!res.ok && res.error) {
      setApiError(`GAS 상태 동기화 오류: ${res.error}`);
    } else if (status === 'in_progress' && cleanedNote) {
      showToast('success', `방문 안내 저장됨 · "${cleanedNote}"`);
    } else if (status === 'resolved') {
      showToast('success', '신고 건이 완료 처리되었습니다');
    }
  };

  const handleDeleteTicket = async (id: string) => {
    const res = await deleteTicket(id);
    setTickets((prev) => prev.filter((t) => t.id !== id));
    if (!res.ok && res.error) {
      setApiError(`GAS 삭제 동기화 오류: ${res.error}`);
    }
  };

  const pendingCount = useMemo(
    () => tickets.filter((t) => t.status === 'pending').length,
    [tickets]
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        mode={mode}
        onModeChange={setMode}
        pendingCount={pendingCount}
      />

      <main className="flex-1">
        {mode === 'teacher' ? (
          <TeacherReportView
            teachers={teachers}
            teacher={teacher}
            recognitionSource={recognitionSource}
            onSelectTeacher={handleSelectTeacher}
            tickets={tickets}
            loading={loading}
            onRefresh={loadTickets}
            onSubmitTicket={handleSubmitTicket}
          />
        ) : (
          <AdminDashboardView
            teachers={teachers}
            teacherSource={teacherSource}
            syncingTeachers={syncingTeachers}
            onSyncTeachers={() => syncTeachersFromGas({ silent: false })}
            tickets={tickets}
            loading={loading}
            apiMode={apiMode}
            apiError={apiError}
            onRefresh={loadTickets}
            onUpdateTicket={handleUpdateTicket}
            onDeleteTicket={handleDeleteTicket}
            onOpenGasSettings={() => setGasSettingsOpen(true)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <span>상일미디어고등학교 교원 PC 고장 신고 및 관제 시스템 (PC119)</span>
          <span className="font-medium text-slate-600">copyright 2026 싱글라이더</span>
        </div>
      </footer>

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
