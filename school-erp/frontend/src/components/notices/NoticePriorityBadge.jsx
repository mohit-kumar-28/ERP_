import React from 'react';

const PRIORITY_STYLES = {
  LOW: 'bg-slate-100 text-[#64748B]',
  NORMAL: 'bg-blue-50 text-[#2563EB]',
  HIGH: 'bg-amber-50 text-[#D97706]',
  URGENT: 'bg-red-50 text-[#DC2626] border border-red-200',
};

export default function NoticePriorityBadge({ priority = 'NORMAL' }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
        PRIORITY_STYLES[priority] || PRIORITY_STYLES.NORMAL
      }`}
    >
      {priority}
    </span>
  );
}
