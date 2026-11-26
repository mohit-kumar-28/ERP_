import React, { useState, useEffect } from 'react';
import {
  Clock,
  Printer,
  Calendar,
  Building2,
  User,
  MapPin,
  Coffee,
  Utensils,
  AlertCircle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import WeeklyTimetableGrid from '../../components/timetable/WeeklyTimetableGrid';
import TimetablePrintView from '../../components/timetable/TimetablePrintView';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import { timetableService } from '../../services/timetableService';

export default function TeacherTimetable() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  useEffect(() => {
    const fetchTeacherTimetable = async () => {
      try {
        setLoading(true);
        const res = await timetableService.getTeacherView();
        setData(res);
      } catch (err) {
        console.error('Failed to load teacher timetable', err);
      } finally {
        setLoading(false);
      }
    };
    fetchTeacherTimetable();
  }, []);

  if (loading || !data) {
    return (
      <DashboardLayout>
        <LoadingState message="Retrieving your teaching schedule..." />
      </DashboardLayout>
    );
  }

  const todayClasses = data.today_schedule || [];

  return (
    <DashboardLayout>
      <PageHeader
        title="My Teaching Schedule"
        subtitle={`Faculty Member: ${data.teacher_name} (${data.employee_id}) — Academic Year 2026–2027`}
        breadcrumbs={[{ label: 'Teacher', path: '/teacher/dashboard' }, { label: 'My Timetable' }]}
        badge="Official Faculty Roster"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Printer}
            onClick={() => setIsPrintOpen(true)}
          >
            Print Teaching Schedule
          </Button>
        }
      />

      {/* Today's Teaching Schedule Card */}
      <Card className="p-6 mb-8 border border-[#E2E8F0]">
        <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F9] mb-4">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-[#17365D]" />
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">Today's Teaching Schedule</h3>
              <p className="text-xs text-[#64748B]">Upcoming classroom lectures and periods for today.</p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#16A34A] bg-[#16A34A]/10 px-3 py-1 rounded-full">
            {todayClasses.filter((c) => c.entry_type === 'LECTURE').length} Classes Today
          </span>
        </div>

        {todayClasses.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#94A3B8] italic">
            No teaching periods scheduled for today.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {todayClasses.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-[#64748B] mb-1">
                    <span className="font-bold text-[#17365D]">P{item.period_number}</span>
                    <span className="font-mono">{item.start_time}–{item.end_time}</span>
                  </div>
                  <h4 className="font-bold text-sm text-[#1E293B]">{item.subject_name}</h4>
                  <div className="text-xs font-medium text-[#3B82F6] mt-0.5">{item.class_section_name}</div>
                </div>

                {item.room_number && (
                  <div className="mt-3 pt-2 border-t border-[#E2E8F0] text-[11px] text-[#64748B] flex items-center gap-1 font-mono">
                    <MapPin className="w-3 h-3 text-[#F59E0B]" />
                    <span>{item.room_number}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Complete Weekly Schedule Grid */}
      <div>
        <h3 className="text-base font-bold text-[#1E293B] mb-3">Weekly Teaching Timetable</h3>
        <WeeklyTimetableGrid
          schedule={data.schedule}
          isEditable={false}
          role="TEACHER"
        />
      </div>

      {/* Print View Modal */}
      <TimetablePrintView
        isOpen={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
        title={`Faculty Teaching Schedule: ${data.teacher_name}`}
        subtitle={`Employee ID: ${data.employee_id}`}
        schedule={data.schedule}
        academicYear="2026-2027"
      />
    </DashboardLayout>
  );
}
