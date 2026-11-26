import React from 'react';
import { CheckCircle2, Clock, AlertCircle, XCircle, PieChart } from 'lucide-react';

const FEE_STATUS_MAP = {
  PAID: { label: 'Paid', icon: CheckCircle2, classes: 'bg-green-50 text-[#16A34A] border-green-200' },
  PARTIAL: { label: 'Partially Paid', icon: PieChart, classes: 'bg-blue-50 text-[#2563EB] border-blue-200' },
  UNPAID: { label: 'Unpaid', icon: Clock, classes: 'bg-amber-50 text-[#D97706] border-amber-200' },
  OVERDUE: { label: 'Overdue', icon: AlertCircle, classes: 'bg-red-50 text-[#DC2626] border-red-200' },
  CANCELLED: { label: 'Cancelled', icon: XCircle, classes: 'bg-slate-100 text-[#64748B] border-slate-200' },
};

export function formatINR(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export default function FeeStatusBadge({ status = 'UNPAID' }) {
  const cfg = FEE_STATUS_MAP[status] || FEE_STATUS_MAP.UNPAID;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${cfg.classes}`}>
      <Icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}
