import React from 'react';
import {
  Clock,
  MapPin,
  User,
  Coffee,
  Utensils,
  Sparkles,
  Edit2,
  Trash2,
  Plus,
} from 'lucide-react';

export default function WeeklyTimetableGrid({
  schedule = {}, // Map of day -> array of timetable entries
  isEditable = false,
  onEditEntry,
  onDeleteEntry,
  onAddSlot,
  role = 'PRINCIPAL',
}) {
  const weekdays = [
    { code: 'MON', label: 'Monday' },
    { code: 'TUE', label: 'Tuesday' },
    { code: 'WED', label: 'Wednesday' },
    { code: 'THU', label: 'Thursday' },
    { code: 'FRI', label: 'Friday' },
    { code: 'SAT', label: 'Saturday' },
  ];

  const getEntryBadge = (entry) => {
    switch (entry.entry_type) {
      case 'SHORT_BREAK':
        return {
          bg: 'bg-amber-50 border-amber-200 text-[#B45309]',
          icon: Coffee,
          tag: 'Short Break',
        };
      case 'LUNCH_BREAK':
        return {
          bg: 'bg-indigo-50 border-indigo-200 text-[#4338CA]',
          icon: Utensils,
          tag: 'Lunch Break',
        };
      case 'ACTIVITY':
        return {
          bg: 'bg-purple-50 border-purple-200 text-[#7E22CE]',
          icon: Sparkles,
          tag: 'Activity / Assembly',
        };
      default:
        return {
          bg: 'bg-white border-[#E2E8F0] text-[#1E293B]',
          icon: null,
          tag: 'Lecture',
        };
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <div className="min-w-[900px]">
          {/* Weekday Columns Header */}
          <div className="grid grid-cols-6 bg-[#F8FAFC] border-b border-[#E2E8F0] text-center text-xs font-bold uppercase tracking-wider text-[#17365D]">
            {weekdays.map((day) => (
              <div key={day.code} className="py-3 px-3 border-r border-[#E2E8F0] last:border-r-0">
                <span>{day.label}</span>
              </div>
            ))}
          </div>

          {/* Weekday Columns Content */}
          <div className="grid grid-cols-6 divide-x divide-[#E2E8F0] min-h-[500px]">
            {weekdays.map((day) => {
              const dayEntries = schedule[day.code] || [];

              return (
                <div key={day.code} className="p-2 space-y-2.5 flex flex-col justify-start bg-[#FAFBFD]/50">
                  {dayEntries.length === 0 ? (
                    <div className="py-12 text-center text-xs text-[#94A3B8] italic">
                      No periods scheduled
                    </div>
                  ) : (
                    dayEntries.map((entry) => {
                      const badge = getEntryBadge(entry);
                      const BadgeIcon = badge.icon;
                      const isLecture = entry.entry_type === 'LECTURE';

                      return (
                        <div
                          key={entry.id}
                          className={`p-3 rounded-xl border transition-all shadow-xs relative group ${badge.bg}`}
                        >
                          {/* Top: Period & Timing */}
                          <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] mb-1.5">
                            <span className="font-bold text-[#17365D] bg-[#17365D]/5 px-1.5 py-0.5 rounded">
                              P{entry.period_number}
                            </span>
                            <span className="flex items-center gap-1 font-mono">
                              <Clock className="w-3 h-3 text-[#3B82F6]" />
                              {entry.start_time}–{entry.end_time}
                            </span>
                          </div>

                          {/* Subject / Title */}
                          <div className="font-bold text-xs text-[#1E293B] mb-1 flex items-center gap-1.5">
                            {BadgeIcon && <BadgeIcon className="w-3.5 h-3.5 shrink-0" />}
                            <span className="truncate">{entry.subject_name}</span>
                          </div>

                          {/* Extra info for Lectures: Teacher & Room */}
                          {isLecture && (
                            <div className="space-y-1 text-[11px] text-[#64748B] pt-1 border-t border-[#F1F5F9]">
                              {entry.teacher_name && (
                                <div className="flex items-center gap-1 truncate font-medium text-[#1E293B]">
                                  <User className="w-3 h-3 text-[#16A34A] shrink-0" />
                                  <span className="truncate">{entry.teacher_name}</span>
                                </div>
                              )}
                              {entry.room_number && (
                                <div className="flex items-center gap-1 font-mono text-[10px]">
                                  <MapPin className="w-3 h-3 text-[#F59E0B] shrink-0" />
                                  <span>{entry.room_number}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Principal Actions: Edit / Delete */}
                          {isEditable && (
                            <div className="absolute top-2 right-2 hidden group-hover:flex items-center gap-1 bg-white/90 backdrop-blur-xs p-1 rounded-lg border border-[#E2E8F0] shadow-xs">
                              <button
                                type="button"
                                onClick={() => onEditEntry && onEditEntry(entry)}
                                className="p-1 text-[#64748B] hover:text-[#2563EB] rounded transition-colors"
                                title="Edit Slot"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEntry && onDeleteEntry(entry)}
                                className="p-1 text-[#64748B] hover:text-[#DC2626] rounded transition-colors"
                                title="Delete Slot"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  {/* Add Slot Quick Button in Edit Mode */}
                  {isEditable && onAddSlot && (
                    <button
                      type="button"
                      onClick={() => onAddSlot(day.code)}
                      className="w-full py-2 border border-dashed border-[#CBD5E1] rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#17365D] hover:border-[#17365D] hover:bg-white transition-all flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Slot
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
