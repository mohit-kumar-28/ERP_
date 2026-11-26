import React from 'react';
import { FolderOpen } from 'lucide-react';
import Button from '../common/Button';

export default function EmptyState({
  title = 'No Records Found',
  description = 'There are no active records in this section yet.',
  icon: Icon = FolderOpen,
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-white rounded-2xl border border-[#E2E8F0]">
      <div className="w-14 h-14 rounded-2xl bg-[#F5F7FB] border border-[#E2E8F0] flex items-center justify-center text-[#64748B] mb-4">
        <Icon className="w-7 h-7" />
      </div>
      <h4 className="text-base font-bold text-[#1E293B] mb-1">{title}</h4>
      <p className="text-xs sm:text-sm text-[#64748B] max-w-sm mb-5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
