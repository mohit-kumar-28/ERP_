import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import AttendancePercentageCard from '../../components/attendance/AttendancePercentageCard';
import AttendanceCalendar from '../../components/attendance/AttendanceCalendar';
import DataTable from '../../components/common/DataTable';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { attendanceService } from '../../services/attendanceService';
import { dashboardService } from '../../services/dashboardService';
import { ATTENDANCE_STATUS_CONFIG } from '../../components/attendance/AttendanceStatusButton';
import { Users, AlertTriangle } from 'lucide-react';

export default function ParentAttendance() {
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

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

  // Fetch attendance for selected child
  useEffect(() => {
    if (!selectedChildId) return;

    const fetchChildAttendance = async () => {
      try {
        setLoading(true);
        const data = await attendanceService.getStudentSummary({ student_id: selectedChildId });
        setSummary(data);
      } catch (err) {
        console.error('Failed to load child attendance', err);
      } finally {
        setLoading(false);
      }
    };
    fetchChildAttendance();
  }, [selectedChildId]);

  const columns = [
    {
      key: 'date',
      label: 'Date (DD-MM-YYYY)',
      render: (val) => {
        if (!val) return '—';
        const [yyyy, mm, dd] = val.split('-');
        return <span className="font-semibold text-xs text-[#1E293B]">{dd ? `${dd}-${mm}-${yyyy}` : val}</span>;
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => {
        const config = ATTENDANCE_STATUS_CONFIG[val] || ATTENDANCE_STATUS_CONFIG.PRESENT;
        const Icon = config.icon;
        return (
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${config.bgBadge}`}>
            <Icon className="w-3 h-3" />
            {config.label}
          </span>
        );
      },
    },
    {
      key: 'marked_by_name',
      label: 'Recorded By',
      render: (val) => <span className="text-xs text-[#64748B]">{val || 'Teacher'}</span>,
    },
    {
      key: 'remarks',
      label: 'Teacher Remarks',
      render: (val) => <span className="text-xs text-[#64748B] italic">{val || '—'}</span>,
    },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="Children Attendance Portal"
        subtitle="Review attendance percentages, daily absence alerts, and monthly attendance calendars for your enrolled children."
        breadcrumbs={[{ label: 'Parent', path: '/parent/dashboard' }, { label: 'Attendance' }]}
        badge="Parental Monitoring"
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

      {loading || !summary ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading child attendance history..." />
        </div>
      ) : (
        <>
          {summary.attendance_percentage < 75 && (
            <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-[#B45309] flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0" />
              <div>
                <span className="font-bold">Attendance Notice:</span> Current attendance rate is {summary.attendance_percentage}%, which is below the school standard requirement of 75%. Please consult your class supervisor.
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <div className="lg:col-span-1">
              <AttendancePercentageCard
                percentage={summary.attendance_percentage}
                totalDays={summary.total_working_days}
                presentDays={summary.present_days}
                absentDays={summary.absent_days}
                lateDays={summary.late_days}
                halfDayDays={summary.half_day_days}
                leaveDays={summary.leave_days}
                title={summary.student_name}
                subtitle={`${summary.admission_number} • ${summary.class_section}`}
              />
            </div>
            <div className="lg:col-span-2">
              <AttendanceCalendar calendarData={summary.calendar_data} />
            </div>
          </div>

          <div>
            <h3 className="text-base font-bold text-[#1E293B] mb-3">Recent Check-In Entries</h3>
            <DataTable
              columns={columns}
              data={summary.recent_records}
              emptyTitle="No Records Logged"
              emptyMessage="Attendance entries will appear here once recorded by the faculty."
            />
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
