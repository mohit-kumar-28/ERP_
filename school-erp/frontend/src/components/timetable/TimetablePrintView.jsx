import React from 'react';
import Button from '../common/Button';
import { Printer, X } from 'lucide-react';

export default function TimetablePrintView({
  isOpen,
  onClose,
  title = 'Institutional Class Timetable',
  subtitle,
  schedule = {},
  academicYear = '2026-2027',
}) {
  if (!isOpen) return null;

  const weekdays = [
    { code: 'MON', label: 'Monday' },
    { code: 'TUE', label: 'Tuesday' },
    { code: 'WED', label: 'Wednesday' },
    { code: 'THU', label: 'Thursday' },
    { code: 'FRI', label: 'Friday' },
    { code: 'SAT', label: 'Saturday' },
  ];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden print:m-0 print:border-none print:shadow-none">
        {/* Modal Controls (Hidden in print) */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between print:hidden">
          <span className="text-xs font-bold uppercase tracking-wider text-[#17365D]">
            Print Preview
          </span>
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" icon={Printer} onClick={handlePrint}>
              Print Timetable
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded text-[#94A3B8] hover:text-[#1E293B]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div className="p-8 print:p-4 text-[#1E293B] font-sans">
          {/* Institution Header */}
          <div className="text-center pb-6 border-b-2 border-[#17365D]">
            <h1 className="text-xl font-extrabold uppercase tracking-wide text-[#17365D]">
              Modern School Management ERP
            </h1>
            <h2 className="text-base font-bold mt-1 text-[#1E293B]">{title}</h2>
            <p className="text-xs text-[#64748B] mt-0.5 font-medium">
              Academic Session: {academicYear} • {subtitle}
            </p>
          </div>

          {/* Schedule Table */}
          <div className="mt-6 border border-[#CBD5E1] rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#17365D] font-bold">
                  <th className="py-2.5 px-3 border-r border-[#CBD5E1] w-24">Day</th>
                  <th className="py-2.5 px-3">Scheduled Periods (Subjects, Faculty & Rooms)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]">
                {weekdays.map((day) => {
                  const periods = schedule[day.code] || [];
                  return (
                    <tr key={day.code}>
                      <td className="py-3 px-3 font-bold border-r border-[#CBD5E1] bg-[#F8FAFC]">
                        {day.label}
                      </td>
                      <td className="py-2 px-3">
                        {periods.length === 0 ? (
                          <span className="text-[#94A3B8] italic">No periods</span>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {periods.map((p) => (
                              <div
                                key={p.id}
                                className="p-2 border border-[#CBD5E1] rounded bg-white text-[11px] leading-tight min-w-[120px]"
                              >
                                <div className="font-bold text-[#17365D]">
                                  P{p.period_number}: {p.subject_name}
                                </div>
                                <div className="text-[#64748B] font-mono text-[10px]">
                                  {p.start_time}–{p.end_time}
                                </div>
                                {p.teacher_name && (
                                  <div className="text-[#1E293B] font-medium text-[10px]">
                                    {p.teacher_name}
                                  </div>
                                )}
                                {p.room_number && (
                                  <div className="text-[#64748B] text-[10px]">
                                    Room: {p.room_number}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Signatures Footer */}
          <div className="mt-12 pt-8 flex items-center justify-between text-xs font-semibold text-[#1E293B]">
            <div>
              <div className="w-40 border-b border-black mb-1" />
              <span>Academic In-Charge</span>
            </div>
            <div>
              <div className="w-40 border-b border-black mb-1" />
              <span>Principal Signature</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
