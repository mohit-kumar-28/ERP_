import React from 'react';
import { Check, X, Clock, SunMedium, CalendarOff } from 'lucide-react';

export const ATTENDANCE_STATUS_CONFIG = {
  PRESENT: {
    label: 'Present',
    short: 'P',
    icon: Check,
    bgActive: 'bg-[#16A34A] text-white shadow-xs',
    bgBadge: 'bg-[#16A34A]/10 text-[#16A34A] border-green-200',
    color: '#16A34A',
    countAsPresent: true,
  },
  ABSENT: {
    label: 'Absent',
    short: 'A',
    icon: X,
    bgActive: 'bg-[#DC2626] text-white shadow-xs',
    bgBadge: 'bg-[#DC2626]/10 text-[#DC2626] border-red-200',
    color: '#DC2626',
    countAsPresent: false,
  },
  LATE: {
    label: 'Late',
    short: 'L',
    icon: Clock,
    bgActive: 'bg-[#F59E0B] text-white shadow-xs',
    bgBadge: 'bg-[#F59E0B]/10 text-[#F59E0B] border-amber-200',
    color: '#F59E0B',
    countAsPresent: true,
  },
  HALF_DAY: {
    label: 'Half Day',
    short: 'HD',
    icon: SunMedium,
    bgActive: 'bg-[#6366F1] text-white shadow-xs',
    bgBadge: 'bg-[#6366F1]/10 text-[#6366F1] border-indigo-200',
    color: '#6366F1',
    countAsPresent: true,
  },
  LEAVE: {
    label: 'Leave',
    short: 'LV',
    icon: CalendarOff,
    bgActive: 'bg-[#3B82F6] text-white shadow-xs',
    bgBadge: 'bg-[#3B82F6]/10 text-[#3B82F6] border-blue-200',
    color: '#3B82F6',
    countAsPresent: false,
  },
};

export default function AttendanceStatusButton({
  status,
  selectedStatus,
  onClick,
  disabled = false,
  size = 'md',
}) {
  const config = ATTENDANCE_STATUS_CONFIG[status] || ATTENDANCE_STATUS_CONFIG.PRESENT;
  const isSelected = selectedStatus === status;
  const Icon = config.icon;

  const sizeClasses = {
    sm: 'px-2.5 py-1 text-xs gap-1',
    md: 'px-3 py-1.5 text-xs font-semibold gap-1.5',
    lg: 'px-4 py-2 text-sm font-bold gap-2',
  };

  return (
    <button
      type="button"
      onClick={() => onClick && onClick(status)}
      disabled={disabled}
      className={`
        inline-flex items-center justify-center rounded-xl transition-all duration-150 select-none cursor-pointer
        ${sizeClasses[size] || sizeClasses.md}
        ${
          isSelected
            ? config.bgActive
            : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]'
        }
        disabled:opacity-50 disabled:cursor-not-allowed
      `}
      title={config.label}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{config.label}</span>
    </button>
  );
}
