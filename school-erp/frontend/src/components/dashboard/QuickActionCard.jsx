import React from 'react';
import Card from '../common/Card';
import { ArrowUpRight } from 'lucide-react';

export default function QuickActionCard({
  title,
  description,
  icon: Icon,
  onClick,
  badge,
  disabled = false,
  className = '',
}) {
  return (
    <Card
      hoverEffect={!disabled}
      onClick={!disabled ? onClick : undefined}
      className={`p-5 border border-[#E2E8F0] cursor-pointer group flex items-start gap-4 transition-all ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'hover:border-[#17365D]'
      } ${className}`}
    >
      <div className="w-10 h-10 rounded-xl bg-[#17365D]/5 text-[#17365D] flex items-center justify-center shrink-0 group-hover:bg-[#17365D] group-hover:text-white transition-colors">
        <Icon className="w-5 h-5" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#1E293B] group-hover:text-[#17365D] transition-colors truncate">
            {title}
          </h4>
          <ArrowUpRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#17365D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </div>
        <p className="text-xs text-[#64748B] mt-0.5 line-clamp-2">{description}</p>
        {badge && (
          <span className="inline-block mt-2 text-[10px] font-semibold text-[#17365D] bg-[#F1F5F9] px-2 py-0.5 rounded">
            {badge}
          </span>
        )}
      </div>
    </Card>
  );
}
