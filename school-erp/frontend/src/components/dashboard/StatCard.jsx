import React from 'react';
import Card from '../common/Card';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function StatCard({
  title,
  value,
  subtitle,
  change,
  trend = 'neutral',
  icon: Icon,
  iconColor = 'text-[#17365D]',
  iconBg = 'bg-[#17365D]/10',
  className = '',
}) {
  return (
    <Card hoverEffect className={`p-6 border border-[#E2E8F0] ${className}`}>
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">{title}</p>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-[#1E293B] tracking-tight">{value}</h3>
        </div>
        {Icon && (
          <div className={`w-12 h-12 rounded-xl ${iconBg} ${iconColor} flex items-center justify-center shrink-0`}>
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>

      {(subtitle || change) && (
        <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
          {subtitle && <span className="text-[#64748B] font-medium">{subtitle}</span>}
          {change && (
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                trend === 'up'
                  ? 'text-[#16A34A]'
                  : trend === 'down'
                  ? 'text-[#DC2626]'
                  : 'text-[#64748B]'
              }`}
            >
              {trend === 'up' && <TrendingUp className="w-3.5 h-3.5" />}
              {trend === 'down' && <TrendingDown className="w-3.5 h-3.5" />}
              {trend === 'neutral' && <Minus className="w-3.5 h-3.5" />}
              {change}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}
