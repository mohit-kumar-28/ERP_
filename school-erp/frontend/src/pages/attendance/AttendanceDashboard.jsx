import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  SunMedium,
  CalendarOff,
  Building2,
  Calendar,
  ArrowRight,
  FileText,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import { attendanceService } from '../../services/attendanceService';
import { useAuth } from '../../context/AuthContext';

export default function AttendanceDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchSummary = async () => {
    try {
      setLoading(true);
      const data = await attendanceService.getDailySummary({ date: selectedDate });
      setSummary(data);
    } catch (err) {
      console.error('Failed to load daily attendance summary', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, [selectedDate]);

  const isPrincipal = user?.role === 'PRINCIPAL';

  return (
    <DashboardLayout>
      <PageHeader
        title="Attendance Command Center"
        subtitle="Real-time daily attendance monitoring, class completion tracking, and institutional statistics."
        breadcrumbs={[
          { label: isPrincipal ? 'Principal' : 'Teacher', path: isPrincipal ? '/principal/dashboard' : '/teacher/dashboard' },
          { label: 'Attendance' },
        ]}
        badge="Daily Monitoring"
        action={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={FileText}
              onClick={() => navigate(isPrincipal ? '/principal/attendance/reports' : '/teacher/attendance/history')}
            >
              Reports & History
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={CalendarCheck}
              onClick={() => navigate(isPrincipal ? '/principal/attendance/mark' : '/teacher/attendance')}
            >
              Take Attendance
            </Button>
          </div>
        }
      />

      {/* Date Selector Banner */}
      <Card className="p-4 mb-6 border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Calendar className="w-5 h-5 text-[#17365D]" />
          <div>
            <h4 className="text-sm font-bold text-[#1E293B]">Selected Attendance Date</h4>
            <p className="text-xs text-[#64748B]">Viewing official attendance records for this date.</p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white font-semibold text-[#1E293B] focus:border-[#17365D] outline-none"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
            className="text-xs font-semibold text-[#3B82F6] hover:underline"
          >
            Today
          </button>
        </div>
      </Card>

      {/* Loading state */}
      {loading || !summary ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Aggregating daily attendance figures..." />
        </div>
      ) : (
        <>
          {/* Top 6 Attendance Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-8">
            <StatCard
              title="Total Enrolled"
              value={summary.total_enrolled}
              subtitle="Registered students"
              icon={Users}
              iconColor="text-[#17365D]"
              iconBg="bg-[#17365D]/10"
            />
            <StatCard
              title="Present Today"
              value={summary.present_count}
              subtitle="Attended class"
              icon={CheckCircle2}
              iconColor="text-[#16A34A]"
              iconBg="bg-[#16A34A]/10"
            />
            <StatCard
              title="Absent Today"
              value={summary.absent_count}
              subtitle="Unexcused absence"
              icon={XCircle}
              iconColor="text-[#DC2626]"
              iconBg="bg-[#DC2626]/10"
            />
            <StatCard
              title="Late Arrivals"
              value={summary.late_count}
              subtitle="Recorded as present"
              icon={Clock}
              iconColor="text-[#F59E0B]"
              iconBg="bg-[#F59E0B]/10"
            />
            <StatCard
              title="Half Day / Leave"
              value={summary.half_day_count + summary.leave_count}
              subtitle={`${summary.half_day_count} Half, ${summary.leave_count} Leave`}
              icon={SunMedium}
              iconColor="text-[#6366F1]"
              iconBg="bg-[#6366F1]/10"
            />
            <StatCard
              title="Attendance Rate"
              value={`${summary.attendance_percentage}%`}
              subtitle="Overall institution"
              icon={TrendingUp}
              iconColor="text-[#3B82F6]"
              iconBg="bg-[#3B82F6]/10"
            />
          </div>

          {/* Section Attendance Completion Matrix */}
          <Card className="p-6 border border-[#E2E8F0]">
            <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F9] mb-4">
              <div>
                <h3 className="text-base font-bold text-[#1E293B]">Class Sections Attendance Status</h3>
                <p className="text-xs text-[#64748B]">
                  Real-time status of attendance submissions by classroom teachers.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#17365D] bg-[#F1F5F9] px-3 py-1 rounded-full">
                {summary.section_summaries?.filter((s) => s.is_completed).length || 0} of{' '}
                {summary.section_summaries?.length || 0} Submitted
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="py-3 px-4">Class & Section</th>
                    <th className="py-3 px-4">Enrolled Students</th>
                    <th className="py-3 px-4">Records Submitted</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {summary.section_summaries && summary.section_summaries.length > 0 ? (
                    summary.section_summaries.map((sec) => (
                      <tr key={sec.section_id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#1E293B]">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#3B82F6]" />
                            <span>{sec.full_name}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#64748B]">{sec.total_students} Students</td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#17365D]">
                          {sec.marked_students} / {sec.total_students}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              sec.is_completed
                                ? 'bg-[#16A34A]/10 text-[#16A34A]'
                                : 'bg-[#DC2626]/10 text-[#DC2626]'
                            }`}
                          >
                            {sec.is_completed ? 'Completed' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            variant={sec.is_completed ? 'secondary' : 'primary'}
                            size="sm"
                            onClick={() =>
                              navigate(
                                `${
                                  isPrincipal ? '/principal/attendance/mark' : '/teacher/attendance'
                                }?section_id=${sec.section_id}&date=${selectedDate}`
                              )
                            }
                          >
                            {sec.is_completed ? 'Review / Edit' : 'Mark Now'}
                          </Button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-[#94A3B8]">
                        No class sections configured for attendance tracking.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </DashboardLayout>
  );
}
