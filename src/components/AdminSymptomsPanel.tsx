import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import {
  SaveSymptomInput,
  SymptomColorKey,
  SymptomIconKey,
  SymptomItem,
} from '../types/ticket';
import {
  getSymptomBadgeClass,
  getSymptomIconComponent,
  SYMPTOM_COLOR_OPTIONS,
  SYMPTOM_ICON_OPTIONS,
} from '../utils/symptomAppearance';

interface AdminSymptomsPanelProps {
  symptoms: SymptomItem[];
  onSaveSymptom: (input: SaveSymptomInput) => Promise<{ ok: boolean }>;
  onDeleteSymptom: (id: string) => Promise<{ ok: boolean }>;
}

interface SymptomFormState {
  id?: string;
  order: string;
  title: string;
  subtitle: string;
  icon: SymptomIconKey;
  color: SymptomColorKey;
  active: 'Y' | 'N';
}

function getNextOrder(list: SymptomItem[]): number {
  if (list.length === 0) return 1;
  return Math.max(...list.map((s) => s.order || 0)) + 1;
}

export const AdminSymptomsPanel: React.FC<AdminSymptomsPanelProps> = ({
  symptoms,
  onSaveSymptom,
  onDeleteSymptom,
}) => {
  const sortedSymptoms = useMemo(
    () =>
      [...symptoms].sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order;
        return a.id.localeCompare(b.id);
      }),
    [symptoms]
  );

  const activeCount = useMemo(
    () => sortedSymptoms.filter((s) => s.active === 'Y').length,
    [sortedSymptoms]
  );

  const [form, setForm] = useState<SymptomFormState>(() => ({
    order: String(getNextOrder(symptoms)),
    title: '',
    subtitle: '',
    icon: 'wrench',
    color: 'blue',
    active: 'Y',
  }));
  const [savingForm, setSavingForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isEditing = Boolean(form.id);

  const resetToCreate = (nextList: SymptomItem[] = sortedSymptoms) => {
    setForm({
      order: String(getNextOrder(nextList)),
      title: '',
      subtitle: '',
      icon: 'wrench',
      color: 'blue',
      active: 'Y',
    });
  };

  const handleStartEdit = (item: SymptomItem) => {
    setForm({
      id: item.id,
      order: String(item.order),
      title: item.title,
      subtitle: item.subtitle,
      icon: item.icon,
      color: item.color,
      active: item.active,
    });
    setConfirmDeleteId(null);
  };

  const handleToggleActive = async (item: SymptomItem) => {
    if (busyId) return;
    setBusyId(item.id);
    const nextActive: 'Y' | 'N' = item.active === 'Y' ? 'N' : 'Y';
    try {
      await onSaveSymptom({
        id: item.id,
        order: item.order,
        title: item.title,
        subtitle: item.subtitle,
        icon: item.icon,
        color: item.color,
        active: nextActive,
      });
      if (form.id === item.id) {
        setForm((prev) => ({ ...prev, active: nextActive }));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirmed = async (id: string) => {
    setBusyId(id);
    try {
      const res = await onDeleteSymptom(id);
      setConfirmDeleteId(null);
      if (res.ok && form.id === id) {
        resetToCreate(sortedSymptoms.filter((s) => s.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = form.title.trim();
    if (!cleanedTitle || savingForm) return;

    const parsedOrder = parseInt(form.order, 10);
    const order =
      Number.isFinite(parsedOrder) && parsedOrder > 0
        ? parsedOrder
        : getNextOrder(sortedSymptoms);

    setSavingForm(true);
    try {
      const res = await onSaveSymptom({
        id: form.id,
        order,
        title: cleanedTitle,
        subtitle: form.subtitle.trim(),
        icon: form.icon,
        color: form.color,
        active: form.active,
      });
      if (res.ok) {
        const nextOrder = isEditing
          ? getNextOrder(sortedSymptoms)
          : Math.max(order + 1, getNextOrder(sortedSymptoms) + 1);
        setForm({
          order: String(nextOrder),
          title: '',
          subtitle: '',
          icon: 'wrench',
          color: 'blue',
          active: 'Y',
        });
      }
    } finally {
      setSavingForm(false);
    }
  };

  const PreviewIcon = getSymptomIconComponent(form.icon);
  const previewBadgeClass = getSymptomBadgeClass(form.color);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
      {/* Left: Registered Symptoms List & Quick Controls */}
      <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-[#0F2342] tabular-nums">
              등록된 증상 항목 ({sortedSymptoms.length}개 · 교원 화면 표시 {activeCount}개)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              구글 시트 &apos;증상목록&apos; 탭과 실시간 동기화됩니다. 사용(Y) 항목만 교원 화면에 순서대로 표시됩니다.
            </p>
          </div>
          {isEditing && (
            <button
              type="button"
              onClick={() => resetToCreate()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#0F294A] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              새 증상 추가
            </button>
          )}
        </div>

        {sortedSymptoms.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            등록된 증상 항목이 없습니다. 우측 폼에서 새 증상을 추가해 주세요.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedSymptoms.map((item) => {
              const IconComponent = getSymptomIconComponent(item.icon);
              const badgeClass = getSymptomBadgeClass(item.color);
              const isItemActive = item.active === 'Y';
              const isBeingEdited = form.id === item.id;
              const isRowBusy = busyId === item.id;

              return (
                <div
                  key={item.id}
                  className={`flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                    isBeingEdited
                      ? 'bg-[#FAF3DF]/55'
                      : isItemActive
                      ? 'bg-white hover:bg-slate-50/70'
                      : 'bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 shrink-0 text-center font-mono text-xs font-bold text-slate-400 tabular-nums">
                      {item.order}
                    </span>
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${badgeClass} ${
                        !isItemActive ? 'opacity-50' : ''
                      }`}
                    >
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-bold truncate ${
                            isItemActive
                              ? 'text-slate-900'
                              : 'text-slate-400 line-through'
                          }`}
                        >
                          {item.title}
                        </span>
                        {!isItemActive && (
                          <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                            숨김
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {item.subtitle || '세부 안내 없음'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                    {/* Active Y/N Toggle Switch */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isItemActive}
                      aria-label={`${item.title} 표시 여부 전환`}
                      disabled={isRowBusy}
                      onClick={() => void handleToggleActive(item)}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <span
                        className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                          isItemActive ? 'bg-[#0F294A]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                            isItemActive ? 'translate-x-3.5' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                      <span
                        className={
                          isItemActive ? 'text-[#0F294A]' : 'text-slate-400'
                        }
                      >
                        {isItemActive ? '사용' : '숨김'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isRowBusy}
                      onClick={() => handleStartEdit(item)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isBeingEdited
                          ? 'border-[#0F294A] bg-[#0F294A] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      수정
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1">
                        <span className="text-[11px] font-semibold text-red-700">
                          삭제?
                        </span>
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => void handleDeleteConfirmed(item.id)}
                          className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-700"
                        >
                          확인
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-white"
                        >
                          취소
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 disabled:opacity-50"
                        aria-label={`${item.title} 삭제`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        삭제
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Add / Edit Symptom Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="text-sm font-bold text-[#0F2342]">
              {isEditing ? '증상 항목 수정' : '새 증상 항목 추가'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              저장 시 구글 시트 &apos;증상목록&apos; 탭과 교원 화면에 즉시 반영됩니다.
            </p>
          </div>
          {isEditing && (
            <button
              type="button"
              onClick={() => resetToCreate()}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" />
              취소
            </button>
          )}
        </div>

        {/* Live Button Preview */}
        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-semibold text-slate-500">
            교원 화면 버튼 미리보기
          </div>
          <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${previewBadgeClass}`}
            >
              <PreviewIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold leading-snug text-slate-900 truncate">
                {form.title.trim() || '증상 제목 미리보기'}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 truncate">
                {form.subtitle.trim() || '세부 증상 안내 문구'}
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-4 gap-3">
            <div className="col-span-1">
              <label
                htmlFor="symptom-order-input"
                className="block text-xs font-semibold text-slate-700"
              >
                표시 순서
              </label>
              <input
                id="symptom-order-input"
                type="number"
                min={1}
                value={form.order}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, order: e.target.value }))
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/15"
              />
            </div>

            <div className="col-span-3">
              <label
                htmlFor="symptom-title-input"
                className="block text-xs font-semibold text-slate-700"
              >
                증상 제목 <span className="text-red-500">*</span>
              </label>
              <input
                id="symptom-title-input"
                type="text"
                required
                value={form.title}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="예: 인터넷·네트워크 안 됨"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="symptom-subtitle-input"
              className="block text-xs font-semibold text-slate-700"
            >
              부제목 (세부 안내)
            </label>
            <input
              id="symptom-subtitle-input"
              type="text"
              value={form.subtitle}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, subtitle: e.target.value }))
              }
              placeholder="예: 인터넷 끊김 · 접속 불가"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/15"
            />
          </div>

          <div>
            <label
              htmlFor="symptom-icon-select"
              className="block text-xs font-semibold text-slate-700"
            >
              아이콘 선택 (12종)
            </label>
            <select
              id="symptom-icon-select"
              value={form.icon}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  icon: e.target.value as SymptomIconKey,
                }))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-[#0F294A] focus:outline-none focus:ring-2 focus:ring-[#0F294A]/15"
            >
              {SYMPTOM_ICON_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700">
              배지 색상 선택 (10종)
            </span>
            <div className="mt-1.5 grid grid-cols-5 gap-1.5">
              {SYMPTOM_COLOR_OPTIONS.map((opt) => {
                const selected = form.color === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, color: opt.key }))
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-all ${
                      selected
                        ? 'border-[#0F294A] bg-slate-50 text-[#0F294A] ring-2 ring-[#0F294A]/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full shrink-0 ${opt.dotClass}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                교원 화면 표시 여부
              </div>
              <div className="text-[11px] text-slate-500">
                숨김(N)으로 설정하면 교원 목록에서 임시 비노출됩니다.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.active === 'Y'}
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  active: prev.active === 'Y' ? 'N' : 'Y',
                }))
              }
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
            >
              <span
                className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                  form.active === 'Y' ? 'bg-[#0F294A]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    form.active === 'Y' ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span
                className={
                  form.active === 'Y' ? 'text-[#0F294A]' : 'text-slate-400'
                }
              >
                {form.active === 'Y' ? '사용 (Y)' : '숨김 (N)'}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            {isEditing && (
              <button
                type="button"
                onClick={() => resetToCreate()}
                disabled={savingForm}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                취소
              </button>
            )}
            <button
              type="submit"
              disabled={savingForm || !form.title.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a3d6b] disabled:opacity-50"
            >
              {isEditing ? (
                <Save className="h-3.5 w-3.5 text-[#E8C96B]" />
              ) : (
                <Plus className="h-3.5 w-3.5 text-[#E8C96B]" />
              )}
              {savingForm
                ? '시트 저장 중...'
                : isEditing
                ? '수정 내용 저장'
                : '새 증상 추가'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
