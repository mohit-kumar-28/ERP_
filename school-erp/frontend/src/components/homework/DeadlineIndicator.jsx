import React from 'react';
import { Calendar, AlertCircle } from 'lucide-react';

export function formatIndianDate(dateStr) {
  if (!dateStr) return '—';
  const parts = String(dateStr).split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export default function DeadlineIndicator({ dueDate, isCompleted = false }) {
  if (!dueDate) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);

  const diffDays = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
  const isOverdue = diffDays < 0 && !isCompleted;
  const isDueSoon = diffDays >= 0 && diffDays <= 2 && !isCompleted;

  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-1 font-semibold text-[#1E293B]">
        <Calendar className="w-3.5 h-3.5 text-[#3B82F6]" />
        Due: {formatIndianDate(dueDate)}
      </span>
      {isOverdue && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 text-[#DC2626] font-bold text-[11px]">
          <AlertCircle className="w-3 h-3" /> Overdue
        </span>
      )}
      {isDueSoon && (
        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-[#D97706] font-bold text-[11px]">
          {diffDays === 0 ? 'Due Today' : `${diffDays}d left`}
        </span>
      )}
    </div>
  );
}
