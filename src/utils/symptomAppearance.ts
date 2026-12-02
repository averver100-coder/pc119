import React from 'react';
import {
  Cpu,
  FileWarning,
  HelpCircle,
  Keyboard,
  MessageSquare,
  Monitor,
  Power,
  Printer,
  ShieldAlert,
  Volume2,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { SymptomColorKey, SymptomIconKey } from '../types/ticket';

export interface SymptomIconOption {
  key: SymptomIconKey;
  label: string;
  component: React.ComponentType<{ className?: string }>;
}

export interface SymptomColorOption {
  key: SymptomColorKey;
  label: string;
  badgeClass: string;
  dotClass: string;
}

export const SYMPTOM_ICON_OPTIONS: SymptomIconOption[] = [
  { key: 'wifi', label: '네트워크 (wifi)', component: WifiOff },
  { key: 'power', label: '전원 (power)', component: Power },
  { key: 'printer', label: '프린터 (printer)', component: Printer },
  { key: 'monitor', label: '모니터 (monitor)', component: Monitor },
  { key: 'file', label: '문서/SW (file)', component: FileWarning },
  { key: 'cpu', label: '속도 (cpu)', component: Cpu },
  { key: 'volume', label: '오디오 (volume)', component: Volume2 },
  { key: 'keyboard', label: '주변기기 (keyboard)', component: Keyboard },
  { key: 'shield', label: '보안/백신 (shield)', component: ShieldAlert },
  { key: 'message', label: '메신저/원격 (message)', component: MessageSquare },
  { key: 'wrench', label: '수리/점검 (wrench)', component: Wrench },
  { key: 'help', label: '기타 (help)', component: HelpCircle },
];

export const SYMPTOM_COLOR_OPTIONS: SymptomColorOption[] = [
  {
    key: 'blue',
    label: '파랑',
    badgeClass: 'bg-blue-50 text-blue-600',
    dotClass: 'bg-blue-500',
  },
  {
    key: 'red',
    label: '빨강',
    badgeClass: 'bg-red-50 text-red-600',
    dotClass: 'bg-red-500',
  },
  {
    key: 'purple',
    label: '보라',
    badgeClass: 'bg-purple-50 text-purple-600',
    dotClass: 'bg-purple-500',
  },
  {
    key: 'cyan',
    label: '청록',
    badgeClass: 'bg-cyan-50 text-cyan-600',
    dotClass: 'bg-cyan-500',
  },
  {
    key: 'amber',
    label: '주황',
    badgeClass: 'bg-amber-50 text-amber-600',
    dotClass: 'bg-amber-500',
  },
  {
    key: 'yellow',
    label: '노랑',
    badgeClass: 'bg-yellow-50 text-yellow-700',
    dotClass: 'bg-yellow-500',
  },
  {
    key: 'pink',
    label: '분홍',
    badgeClass: 'bg-pink-50 text-pink-600',
    dotClass: 'bg-pink-500',
  },
  {
    key: 'emerald',
    label: '에메랄드',
    badgeClass: 'bg-emerald-50 text-emerald-600',
    dotClass: 'bg-emerald-500',
  },
  {
    key: 'indigo',
    label: '남색',
    badgeClass: 'bg-indigo-50 text-indigo-600',
    dotClass: 'bg-indigo-500',
  },
  {
    key: 'slate',
    label: '회색',
    badgeClass: 'bg-slate-100 text-slate-600',
    dotClass: 'bg-slate-500',
  },
];

const ICON_MAP: Record<SymptomIconKey, React.ComponentType<{ className?: string }>> =
  SYMPTOM_ICON_OPTIONS.reduce((acc, item) => {
    acc[item.key] = item.component;
    return acc;
  }, {} as Record<SymptomIconKey, React.ComponentType<{ className?: string }>>);

const COLOR_MAP: Record<SymptomColorKey, SymptomColorOption> =
  SYMPTOM_COLOR_OPTIONS.reduce((acc, item) => {
    acc[item.key] = item;
    return acc;
  }, {} as Record<SymptomColorKey, SymptomColorOption>);

export function normalizeSymptomIconKey(raw: unknown): SymptomIconKey {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === 'wifi' || value === 'wifioff' || value === 'network') return 'wifi';
  if (value === 'power' || value === 'boot') return 'power';
  if (value === 'printer' || value === 'print') return 'printer';
  if (value === 'monitor' || value === 'screen' || value === 'display') return 'monitor';
  if (value === 'file' || value === 'filewarning' || value === 'filetext' || value === 'sw') {
    return 'file';
  }
  if (value === 'cpu' || value === 'speed' || value === 'gauge') return 'cpu';
  if (value === 'volume' || value === 'volume2' || value === 'audio' || value === 'mic') {
    return 'volume';
  }
  if (value === 'keyboard' || value === 'mouse' || value === 'peripheral') return 'keyboard';
  if (value === 'shield' || value === 'shieldalert' || value === 'security') return 'shield';
  if (value === 'message' || value === 'messagesquare' || value === 'remote') return 'message';
  if (value === 'wrench' || value === 'tool' || value === 'repair') return 'wrench';
  if (value === 'help' || value === 'helpcircle' || value === 'other') return 'help';
  return 'wrench';
}

export function normalizeSymptomColorKey(raw: unknown): SymptomColorKey {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value in COLOR_MAP) {
    return value as SymptomColorKey;
  }
  return 'blue';
}

export function getSymptomIconComponent(
  iconKey: string
): React.ComponentType<{ className?: string }> {
  return ICON_MAP[normalizeSymptomIconKey(iconKey)] || Wrench;
}

export function getSymptomBadgeClass(colorKey: string): string {
  return (COLOR_MAP[normalizeSymptomColorKey(colorKey)] || COLOR_MAP.blue).badgeClass;
}
