import React, { useState } from 'react';
import Card from '../common/Card';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { ATTENDANCE_STATUS_CONFIG } from './AttendanceStatusButton';

export default function AttendanceCalendar({
  calendarData = {}, // Map of 'YYYY-MM-DD' -> { status, status_display, remarks }
  initialYear = new Date().getFullYear(),
  initialMonth = new Date().getMonth(), // 0-indexed
}) {
  const [currentYear, setCurrentYear] = useState(initialYear);
  const [currentMonth, setCurrentMonth] = useState(initialMonth);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Calendar calculations
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sunday

  // Convert to Monday-start (Monday: 0, Sunday: 6)
  const startDay = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

  const days = [];
  // Empty slots before month start
  for (let i = 0; i < startDay; i++) {
    days.push(null);
  }
  // Days of current month
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  const formatDayKey = (day) => {
    const mm = String(currentMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${currentYear}-${mm}-${dd}`;
  };

  return (
    <Card className="p-6 border border-[#E2E8F0]">
      {/* Month Navigation Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F9]">
        <div>
          <h3 className="text-base font-bold text-[#17365D]">
            {monthNames[currentMonth]} {currentYear}
          </h3>
          <p className="text-xs text-[#64748B]">Monthly Academic Attendance Calendar</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#64748B] transition-colors"
            title="Previous Month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#64748B] transition-colors"
            title="Next Month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Weekday Labels (Mon - Sun) */}
      <div className="grid grid-cols-7 gap-1 mt-4 text-center text-xs font-bold text-[#64748B] py-2 border-b border-[#F1F5F9]">
        <span>Mon</span>
        <span>Tue</span>
        <span>Wed</span>
        <span>Thu</span>
        <span>Fri</span>
        <span>Sat</span>
        <span className="text-[#DC2626]">Sun</span>
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1 mt-2">
        {days.map((day, idx) => {
          if (day === null) {
            return <div key={idx} className="h-16 bg-[#FAFAFA]/50 rounded-xl" />;
          }

          const dayKey = formatDayKey(day);
          const record = calendarData[dayKey];
          const config = record ? ATTENDANCE_STATUS_CONFIG[record.status] : null;

          return (
            <div
              key={idx}
              className={`h-16 p-1.5 rounded-xl border flex flex-col justify-between transition-all ${
                record
                  ? 'bg-white border-[#E2E8F0] shadow-xs'
                  : 'bg-[#FAFAFA] border-transparent text-[#94A3B8]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1E293B]">{day}</span>
                {config && (
                  <span
                    className={`w-2 h-2 rounded-full`}
                    style={{ backgroundColor: config.color }}
                  />
                )}
              </div>

              {config ? (
                <div
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded text-center truncate ${config.bgBadge}`}
                  title={`${config.label} ${record.remarks ? `— ${record.remarks}` : ''}`}
                >
                  {config.short}
                </div>
              ) : (
                <span className="text-[10px] text-center text-[#CBD5E1]">—</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend Footer */}
      <div className="flex flex-wrap items-center justify-center gap-4 mt-6 pt-4 border-t border-[#F1F5F9] text-xs text-[#64748B]">
        {Object.entries(ATTENDANCE_STATUS_CONFIG).map(([key, cfg]) => (
          <div key={key} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: cfg.color }}
            />
            <span className="font-medium text-[#1E293B]">{cfg.label}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
