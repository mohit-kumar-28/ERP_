import React from 'react';
import {
  BellRing,
  Sun,
  Award,
  Calendar,
  CreditCard,
  AlertTriangle,
  BookOpen,
  Bus,
} from 'lucide-react';

export const NOTICE_CATEGORY_MAP = {
  GENERAL: { label: 'General', icon: BellRing, classes: 'bg-slate-100 text-[#1E293B]' },
  HOLIDAY: { label: 'Holiday', icon: Sun, classes: 'bg-emerald-50 text-[#16A34A]' },
  EXAMINATION: { label: 'Examination', icon: Award, classes: 'bg-indigo-50 text-indigo-700' },
  EVENT: { label: 'Event', icon: Calendar, classes: 'bg-purple-50 text-purple-700' },
  FEE: { label: 'Fee', icon: CreditCard, classes: 'bg-amber-50 text-[#D97706]' },
  EMERGENCY: { label: 'Emergency', icon: AlertTriangle, classes: 'bg-red-50 text-[#DC2626]' },
  ACADEMIC: { label: 'Academic', icon: BookOpen, classes: 'bg-blue-50 text-[#2563EB]' },
  TRANSPORT: { label: 'Transport', icon: Bus, classes: 'bg-cyan-50 text-cyan-700' },
};

export default function NoticeCategoryBadge({ category = 'GENERAL' }) {
  const cfg = NOTICE_CATEGORY_MAP[category] || NOTICE_CATEGORY_MAP.GENERAL;
  const Icon = cfg.icon;

  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold ${cfg.classes}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}
