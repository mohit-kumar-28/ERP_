import React from 'react';
import Card from '../common/Card';
import { Clock } from 'lucide-react';

export default function RecentActivity({ title = 'Recent Activity', activities = [] }) {
  return (
    <Card className="border border-[#E2E8F0] p-6">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
        <h3 className="text-base font-bold text-[#1E293B]">{title}</h3>
        <span className="text-xs font-medium text-[#64748B]">Audit Ledger</span>
      </div>

      {activities.length === 0 ? (
        <p className="text-xs text-[#94A3B8] text-center py-6">No recent actions logged</p>
      ) : (
        <div className="space-y-3.5">
          {activities.map((act) => (
            <div key={act.id} className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8FAFC] transition-colors">
              <div className="w-2 h-2 rounded-full bg-[#17365D] mt-2 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[#1E293B]">{act.title}</p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B] mt-1">
                  <span className="px-1.5 py-0.2 rounded bg-[#F1F5F9] font-medium text-[#475569]">
                    {act.category}
                  </span>
                  <span>•</span>
                  <span>{act.actor}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-[#94A3B8]">
                    <Clock className="w-3 h-3" /> {act.time}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
