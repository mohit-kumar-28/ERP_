import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import AttendancePercentageCard from '../../components/attendance/AttendancePercentageCard';
import AttendanceCalendar from '../../components/attendance/AttendanceCalendar';
import DataTable from '../../components/common/DataTable';
import LoadingState from '../../components/dashboard/LoadingState';
import { attendanceService } from '../../services/attendanceService';
import { ATTENDANCE_STATUS_CONFIG } from '../../components/attendance/AttendanceStatusButton';

export default function StudentAttendance() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStudentAttendance = async () => {
      try {
        setLoading(true);
        const data = await attendanceService.getStudentSummary();
        setSummary(data);
      } catch (err) {
        console.error('Failed to load student attendance', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStudentAttendance();
  }, []);

  if (loading || !summary) {
    return (
      <DashboardLayout>
        <LoadingState message="Retrieving your attendance ledger..." />
      </DashboardLayout>
    );
  }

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
      label: 'Remarks',
      render: (val) => <span className="text-xs text-[#64748B] italic">{val || '—'}</span>,
    },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="My Attendance Profile"
        subtitle={`Official attendance record for ${summary.student_name} (${summary.admission_number}) — ${summary.class_section}`}
        breadcrumbs={[{ label: 'Student', path: '/student/dashboard' }, { label: 'My Attendance' }]}
        badge="Academic Registry"
      />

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
            title="Attendance Summary"
            subtitle={summary.class_section}
          />
        </div>
        <div className="lg:col-span-2">
          <AttendanceCalendar calendarData={summary.calendar_data} />
        </div>
      </div>

      <div>
        <h3 className="text-base font-bold text-[#1E293B] mb-3">Recent Attendance Entries</h3>
        <DataTable
          columns={columns}
          data={summary.recent_records}
          emptyTitle="No Entries Yet"
          emptyMessage="Your attendance entries will appear here once recorded by your class teacher."
        />
      </div>
    </DashboardLayout>
  );
}
