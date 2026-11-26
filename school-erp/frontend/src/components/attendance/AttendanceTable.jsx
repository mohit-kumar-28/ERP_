import React from 'react';
import AttendanceStatusButton, { ATTENDANCE_STATUS_CONFIG } from './AttendanceStatusButton';

export default function AttendanceTable({
  students = [],
  attendanceMap = {}, // student_id -> { status, remarks }
  onStatusChange,
  onRemarksChange,
  disabled = false,
}) {
  if (!students || students.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center text-[#64748B]">
        No enrolled students found for the selected class section.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              <th className="py-3.5 px-4 w-16">Roll</th>
              <th className="py-3.5 px-4 w-32">Admission No</th>
              <th className="py-3.5 px-4">Student Name</th>
              <th className="py-3.5 px-4 text-center">Attendance Status</th>
              <th className="py-3.5 px-4 w-64">Remarks / Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-sm text-[#1E293B]">
            {students.map((student) => {
              const currentRecord = attendanceMap[student.id] || {
                status: 'PRESENT',
                remarks: '',
              };

              return (
                <tr key={student.id} className="hover:bg-[#F8FAFC]/70 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs font-bold text-[#64748B]">
                    {student.roll_number || '—'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono text-xs font-bold text-[#17365D] bg-[#17365D]/10 px-2 py-0.5 rounded">
                      {student.admission_number}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#1E293B]">
                      {student.full_name || `${student.first_name} ${student.last_name}`}
                    </div>
                    <div className="text-xs text-[#64748B]">
                      {student.email || student.username}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      {['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'LEAVE'].map((st) => (
                        <AttendanceStatusButton
                          key={st}
                          status={st}
                          selectedStatus={currentRecord.status}
                          onClick={(newStatus) => onStatusChange(student.id, newStatus)}
                          disabled={disabled}
                          size="sm"
                        />
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <input
                      type="text"
                      placeholder="Optional remarks..."
                      value={currentRecord.remarks || ''}
                      onChange={(e) => onRemarksChange(student.id, e.target.value)}
                      disabled={disabled}
                      className="w-full text-xs px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
