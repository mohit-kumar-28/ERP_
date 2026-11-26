import React, { useState, useEffect } from 'react';
import {
  Clock,
  Printer,
  Calendar,
  Building2,
  User,
  MapPin,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import WeeklyTimetableGrid from '../../components/timetable/WeeklyTimetableGrid';
import TimetablePrintView from '../../components/timetable/TimetablePrintView';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import { timetableService } from '../../services/timetableService';
import { dashboardService } from '../../services/dashboardService';

export default function ParentTimetable() {
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPrintOpen, setIsPrintOpen] = useState(false);

  // Load parent's linked children
  useEffect(() => {
    const fetchChildren = async () => {
      try {
        const res = await dashboardService.getParentChildren();
        const list = res.children || res;
        setChildren(list);
        if (list.length > 0) {
          setSelectedChildId(list[0].id || list[0].student_id);
        }
      } catch (err) {
        console.error('Failed to load linked children', err);
      }
    };
    fetchChildren();
  }, []);

  // Fetch timetable for selected child
  useEffect(() => {
    if (!selectedChildId) return;

    const fetchChildTimetable = async () => {
      try {
        setLoading(true);
        const res = await timetableService.getParentView({ student_id: selectedChildId });
        setData(res);
      } catch (err) {
        console.error('Failed to load child timetable', err);
      } finally {
        setLoading(false);
      }
    };
    fetchChildTimetable();
  }, [selectedChildId]);

  return (
    <DashboardLayout>
      <PageHeader
        title="Children Class Timetable"
        subtitle="Review classroom schedule, subject curricula, faculty allocations, and break timings for your enrolled children."
        breadcrumbs={[{ label: 'Parent', path: '/parent/dashboard' }, { label: 'Timetable' }]}
        badge="Parental Monitoring"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Printer}
            onClick={() => setIsPrintOpen(true)}
            disabled={!data}
          >
            Print Timetable
          </Button>
        }
      />

      {/* Multi-Child Selector */}
      {children.length > 1 && (
        <Card className="p-4 mb-6 border border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#17365D]" />
            <span className="text-xs font-bold text-[#1E293B]">Select Enrolled Child:</span>
          </div>
          <div className="flex items-center gap-2">
            {children.map((child) => {
              const cId = child.id || child.student_id;
              const isSelected = selectedChildId === cId;
              return (
                <button
                  key={cId}
                  type="button"
                  onClick={() => setSelectedChildId(cId)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-[#17365D] text-white shadow-xs'
                      : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {child.student_name || child.first_name} ({child.admission_number})
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {loading || !data ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading child class timetable..." />
        </div>
      ) : (
        <>
          {/* Today's Schedule Card */}
          <Card className="p-6 mb-8 border border-[#E2E8F0]">
            <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F9] mb-4">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-[#17365D]" />
                <div>
                  <h3 className="text-base font-bold text-[#1E293B]">
                    Today's Schedule: {data.student_name}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Class Cohort: {data.class_section} • Admission No: {data.admission_number}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-[#17365D] bg-[#F1F5F9] px-3 py-1 rounded-full">
                {data.today_schedule?.length || 0} Periods Today
              </span>
            </div>

            {(!data.today_schedule || data.today_schedule.length === 0) ? (
              <div className="py-8 text-center text-xs text-[#94A3B8] italic">
                No classes scheduled for today.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.today_schedule.map((item) => (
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
              role="PARENT"
            />
          </div>

          {/* Print View Modal */}
          <TimetablePrintView
            isOpen={isPrintOpen}
            onClose={() => setIsPrintOpen(false)}
            title={`Class Timetable: ${data.class_section}`}
            subtitle={`Student: ${data.student_name} (${data.admission_number})`}
            schedule={data.schedule}
            academicYear="2026-2027"
          />
        </>
      )}
    </DashboardLayout>
  );
}
