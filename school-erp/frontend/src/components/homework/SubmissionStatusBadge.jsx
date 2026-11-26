import React from 'react';
import { Clock, CheckCircle2, AlertTriangle, Award, RefreshCw } from 'lucide-react';

export const SUBMISSION_STATUS_MAP = {
  PENDING: {
    label: 'Pending',
    icon: Clock,
    classes: 'bg-slate-100 text-[#64748B] border-slate-200',
  },
  SUBMITTED: {
    label: 'Submitted',
    icon: CheckCircle2,
    classes: 'bg-[#3B82F6]/10 text-[#2563EB] border-blue-200',
  },
  LATE: {
    label: 'Late',
    icon: AlertTriangle,
    classes: 'bg-[#F59E0B]/10 text-[#D97706] border-amber-200',
  },
  REVIEWED: {
    label: 'Reviewed',
    icon: Award,
    classes: 'bg-[#16A34A]/10 text-[#16A34A] border-green-200',
  },
};

export default function SubmissionStatusBadge({ status = 'PENDING', resubmissionRequested = false }) {
  if (resubmissionRequested) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border bg-purple-50 text-purple-700 border-purple-200">
        <RefreshCw className="w-3 h-3" />
        Resubmit Requested
      </span>
    );
  }

  const cfg = SUBMISSION_STATUS_MAP[status] || SUBMISSION_STATUS_MAP.PENDING;
  const Icon = cfg.icon;

  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${cfg.classes}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}
