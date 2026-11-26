import React from 'react';
import Card from '../common/Card';
import { ATTENDANCE_STATUS_CONFIG } from './AttendanceStatusButton';
import { Award, CheckCircle2, AlertTriangle, AlertCircle, Calendar } from 'lucide-react';

export default function AttendancePercentageCard({
  percentage = 0,
  totalDays = 0,
  presentDays = 0,
  absentDays = 0,
  lateDays = 0,
  halfDayDays = 0,
  leaveDays = 0,
  title = 'Overall Attendance',
  subtitle = 'Current Academic Cycle',
}) {
  const isHealthy = percentage >= 75;

  return (
    <Card className="p-6 border border-[#E2E8F0]">
      <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
        <div>
          <h3 className="text-base font-bold text-[#1E293B]">{title}</h3>
          <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
            isHealthy
              ? 'bg-[#16A34A]/10 text-[#16A34A]'
              : 'bg-[#DC2626]/10 text-[#DC2626]'
          }`}
        >
          {isHealthy ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5" />
          )}
          {percentage}% Rate
        </span>
      </div>

      <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative flex items-center justify-center">
          <div className="w-24 h-24 rounded-full border-8 border-[#F1F5F9] flex flex-col items-center justify-center">
            <span className="text-2xl font-extrabold text-[#17365D]">{percentage}%</span>
            <span className="text-[10px] text-[#64748B] font-medium">Attended</span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2">
          {/* Progress bar */}
          <div className="w-full bg-[#E2E8F0] h-3 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isHealthy ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
            />
          </div>

          <p className="text-xs text-[#64748B]">
            <span className="font-semibold text-[#1E293B]">Policy:</span> (Present + Late + Half Day) ÷ Total Scheduled Working Days × 100. Minimum recommended attendance threshold is 75%.
          </p>
        </div>
      </div>

      {/* Status Breakdown Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t border-[#F1F5F9] text-center text-xs">
        <div className="p-2 rounded-xl bg-[#16A34A]/5 border border-green-100">
          <span className="text-[#16A34A] font-bold text-sm block">{presentDays}</span>
          <span className="text-[#64748B] text-[11px]">Present</span>
        </div>
        <div className="p-2 rounded-xl bg-[#DC2626]/5 border border-red-100">
          <span className="text-[#DC2626] font-bold text-sm block">{absentDays}</span>
          <span className="text-[#64748B] text-[11px]">Absent</span>
        </div>
        <div className="p-2 rounded-xl bg-[#F59E0B]/5 border border-amber-100">
          <span className="text-[#F59E0B] font-bold text-sm block">{lateDays}</span>
          <span className="text-[#64748B] text-[11px]">Late</span>
        </div>
        <div className="p-2 rounded-xl bg-[#6366F1]/5 border border-indigo-100">
          <span className="text-[#6366F1] font-bold text-sm block">{halfDayDays}</span>
          <span className="text-[#64748B] text-[11px]">Half Day</span>
        </div>
        <div className="p-2 rounded-xl bg-[#3B82F6]/5 border border-blue-100 col-span-2 sm:col-span-1">
          <span className="text-[#3B82F6] font-bold text-sm block">{leaveDays}</span>
          <span className="text-[#64748B] text-[11px]">Leave</span>
        </div>
      </div>
    </Card>
  );
}
