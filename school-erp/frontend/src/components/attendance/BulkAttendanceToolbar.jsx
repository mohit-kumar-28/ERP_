import React from 'react';
import Card from '../common/Card';
import Button from '../common/Button';
import { Calendar, Building2, CheckCheck, Save } from 'lucide-react';

export default function BulkAttendanceToolbar({
  sections = [],
  selectedSection,
  onSectionChange,
  attendanceDate,
  onDateChange,
  onMarkAllPresent,
  onSubmit,
  loading = false,
  stats = { present: 0, absent: 0, late: 0, halfDay: 0, leave: 0, total: 0 },
}) {
  return (
    <Card className="p-4 mb-6 border border-[#E2E8F0]">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Selectors */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Section Picker */}
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#64748B]" />
            <select
              value={selectedSection}
              onChange={(e) => onSectionChange(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] font-semibold focus:border-[#17365D] outline-none cursor-pointer"
            >
              <option value="">Select Class Section</option>
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.academic_class_name} - {sec.name}
                </option>
              ))}
            </select>
          </div>

          {/* Date Picker */}
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#64748B]" />
            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] font-semibold focus:border-[#17365D] outline-none cursor-pointer"
            />
          </div>

          {/* Mark All Present Quick Action */}
          <Button
            variant="secondary"
            size="md"
            icon={CheckCheck}
            onClick={onMarkAllPresent}
            disabled={loading || !selectedSection}
          >
            Mark All Present
          </Button>
        </div>

        {/* Counter Pills & Submit Button */}
        <div className="flex items-center justify-between lg:justify-end gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <span className="px-2 py-1 bg-green-50 text-[#16A34A] rounded-lg border border-green-200">
              {stats.present} P
            </span>
            <span className="px-2 py-1 bg-red-50 text-[#DC2626] rounded-lg border border-red-200">
              {stats.absent} A
            </span>
            <span className="px-2 py-1 bg-amber-50 text-[#F59E0B] rounded-lg border border-amber-200">
              {stats.late} L
            </span>
            <span className="px-2 py-1 bg-indigo-50 text-[#6366F1] rounded-lg border border-indigo-200">
              {stats.halfDay} HD
            </span>
            <span className="px-2 py-1 bg-blue-50 text-[#3B82F6] rounded-lg border border-blue-200">
              {stats.leave} LV
            </span>
          </div>

          <Button
            variant="primary"
            size="md"
            icon={Save}
            onClick={onSubmit}
            disabled={loading || !selectedSection || stats.total === 0}
          >
            {loading ? 'Submitting...' : 'Submit Attendance'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
