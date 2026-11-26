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
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import WeeklyTimetableGrid from '../../components/timetable/WeeklyTimetableGrid';
import TimetablePrintView from '../../components/timetable/TimetablePrintView';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import { timetableService } from '../../services/timetableService';

export default function StudentTimetable() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  useEffect(() => {
    const fetchTimetable = async () => {
      try {
        setLoading(true);
        const res = await timetableService.getStudentView();
        setData(res);
      } catch (err) {
        console.error('Failed to load student timetable', err);
      } finally {
        setLoading(false);
      }
    };
    fetchTimetable();
  }, []);

  if (loading || !data) {
    return (
      <DashboardLayout>
        <LoadingState message="Loading your class timetable..." />
      </DashboardLayout>
    );
  }

  const todayClasses = data.today_schedule || [];

  return (
    <DashboardLayout>
      <PageHeader
        title="Class Timetable"
        subtitle={`Enrolled: ${data.student_name} (${data.admission_number}) — ${data.class_section}`}
        breadcrumbs={[{ label: 'Student', path: '/student/dashboard' }, { label: 'My Timetable' }]}
        badge="Official Class Schedule"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Printer}
            onClick={() => setIsPrintOpen(true)}
          >
            Print Timetable
          </Button>
        }
      />

      {/* Today's Schedule Card */}
      <Card className="p-6 mb-8 border border-[#E2E8F0]">
        <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F9] mb-4">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-[#17365D]" />
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">Today's Routine</h3>
              <p className="text-xs text-[#64748B]">Periods, teachers, and timings for today.</p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#17365D] bg-[#F1F5F9] px-3 py-1 rounded-full">
            {todayClasses.length} Scheduled Periods
          </span>
        </div>

        {todayClasses.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#94A3B8] italic">
            No classes scheduled for today. Enjoy your day!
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
                  {item.teacher_name && (
                    <div className="text-xs text-[#64748B] flex items-center gap-1 mt-1">
                      <User className="w-3 h-3 text-[#16A34A]" /> {item.teacher_name}
                    </div>
                  )}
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

      {/* Weekly Schedule Grid */}
      <div>
        <h3 className="text-base font-bold text-[#1E293B] mb-3">Weekly Academic Schedule</h3>
        <WeeklyTimetableGrid
          schedule={data.schedule}
          isEditable={false}
          role="STUDENT"
        />
      </div>

      {/* Print View Modal */}
      <TimetablePrintView
        isOpen={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
        title={`Class Timetable: ${data.class_section}`}
        subtitle={`Student: ${data.student_name}`}
        schedule={data.schedule}
        academicYear="2026-2027"
      />
    </DashboardLayout>
  );
}
