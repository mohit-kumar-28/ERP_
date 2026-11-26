import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Users,
  Building2,
  CalendarCheck,
  CreditCard,
  Calendar,
  UserPlus,
  BellRing,
  FileText,
  TrendingUp,
  MapPin,
  Clock,
  ArrowRight,
  Bus,
  Award,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import QuickActionCard from '../../components/dashboard/QuickActionCard';
import RecentActivity from '../../components/dashboard/RecentActivity';
import LoadingState from '../../components/dashboard/LoadingState';
import EmptyState from '../../components/dashboard/EmptyState';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { dashboardService } from '../../services/dashboardService';

export default function PrincipalDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        const metrics = await dashboardService.getPrincipalMetrics();
        setData(metrics);
      } catch (err) {
        setError(err.response?.data?.detail || 'Failed to load principal dashboard metrics.');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  if (loading) {
    return (
      <DashboardLayout>
        <LoadingState message="Aggregating school administrative metrics..." />
      </DashboardLayout>
    );
  }

  if (error || !data) {
    return (
      <DashboardLayout>
        <EmptyState title="Dashboard Unavailable" message={error || 'Unable to fetch dashboard data.'} icon={Building2} />
      </DashboardLayout>
    );
  }

  const { stats, attendanceWeekly, feeCollection, recentActivities, upcomingEvents } = data;

  return (
    <DashboardLayout>
      <PageHeader
        title="Executive Principal Dashboard"
        subtitle="Institution-wide operational status, attendance, examinations, transport, and finances."
        breadcrumbs={[{ label: 'Principal' }, { label: 'Dashboard' }]}
        badge="Live Database Metrics"
      />

      {/* 6 Key Executive Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 sm:gap-6 mb-8">
        <StatCard
          title="Total Students"
          value={stats.totalStudents ?? 0}
          subtitle="Active Enrolled"
          icon={GraduationCap}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Teaching Faculty"
          value={stats.totalTeachers ?? 0}
          subtitle="Active Teachers"
          icon={Users}
          iconColor="text-[#245A81]"
          iconBg="bg-[#245A81]/10"
        />
        <StatCard
          title="Classes & Sections"
          value={stats.totalClasses ?? 0}
          subtitle={`${stats.totalSections ?? 0} Sections`}
          icon={Building2}
          iconColor="text-[#3B82F6]"
          iconBg="bg-[#3B82F6]/10"
        />
        <StatCard
          title="Today's Attendance"
          value={`${stats.todayAttendancePct ?? 0}%`}
          subtitle={stats.todayAttendanceCount || '0 / 0'}
          icon={CalendarCheck}
          iconColor="text-[#16A34A]"
          iconBg="bg-[#16A34A]/10"
        />
        <StatCard
          title="Outstanding Fees"
          value={`₹${Number(stats.pendingFees || 0).toLocaleString('en-IN')}`}
          subtitle={`${stats.overdueInvoices ?? 0} Overdue`}
          icon={CreditCard}
          iconColor="text-[#F59E0B]"
          iconBg="bg-[#F59E0B]/10"
        />
        <StatCard
          title="Upcoming Events"
          value={stats.upcomingEventsCount ?? 0}
          subtitle={`${stats.activeVehicles ?? 0} Vehicles • ${stats.transportStudents ?? 0} Riders`}
          icon={Calendar}
          iconColor="text-[#8B5CF6]"
          iconBg="bg-[#8B5CF6]/10"
        />
      </div>

      {/* Middle Row: Attendance Trend & Fee Collection */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card className="p-6 border border-[#E2E8F0] lg:col-span-2">
          <div className="flex items-center justify-between mb-6 pb-3 border-b border-[#F1F5F9]">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">Recent Attendance Trend</h3>
              <p className="text-xs text-[#64748B] mt-0.5">Latest recorded school attendance days</p>
            </div>
            <span className="text-xs font-bold text-[#16A34A] bg-[#16A34A]/10 px-2.5 py-1 rounded-full flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" /> {stats.todayAttendancePct ?? 0}% Today
            </span>
          </div>

          {attendanceWeekly.length === 0 ? (
            <EmptyState title="No Attendance Records" message="Attendance records will appear here once marked." icon={CalendarCheck} />
          ) : (
            <div className="grid grid-cols-5 gap-3 items-end h-44 pt-4 px-2">
              {attendanceWeekly.map((item) => (
                <div key={item.day} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-bold text-[#17365D]">{item.percentage}%</span>
                  <div
                    className="w-full max-w-[48px] bg-[#17365D] hover:bg-[#245A81] rounded-t-lg transition-all duration-300"
                    style={{ height: `${Math.max(8, item.percentage)}%` }}
                  />
                  <span className="text-xs font-medium text-[#64748B] mt-1">{item.day}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 border border-[#E2E8F0] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
              <h3 className="text-base font-bold text-[#1E293B]">Fee Collection</h3>
              <span className="text-xs font-semibold text-[#17365D] bg-[#F5F7FB] px-2 py-0.5 rounded">
                {stats.examsCount ?? 0} Exams • {stats.publishedMarksCount ?? 0} Marks
              </span>
            </div>

            <div className="text-center my-4">
              <div className="text-3xl font-extrabold text-[#17365D]">
                ₹{Number(feeCollection.collected || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-xs text-[#64748B] mt-1">
                of ₹{Number(feeCollection.totalTarget || 0).toLocaleString('en-IN')} invoiced ({feeCollection.percentage}%)
              </p>
            </div>

            <div className="w-full bg-[#E2E8F0] h-3 rounded-full overflow-hidden mb-5">
              <div
                className="bg-[#16A34A] h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, feeCollection.percentage || 0)}%` }}
              />
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Collected:</span>
                <span className="font-bold text-[#16A34A]">₹{Number(feeCollection.collected || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">Outstanding:</span>
                <span className="font-bold text-[#DC2626]">₹{Number(feeCollection.pending || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#F1F5F9]">
            <Button variant="outline" size="sm" fullWidth onClick={() => navigate('/principal/fees')}>
              View Fee Management
            </Button>
          </div>
        </Card>
      </div>

      {/* Quick Actions Row */}
      <div className="mb-8">
        <h3 className="text-base font-bold text-[#1E293B] mb-4">Central Administrative Shortcuts</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <QuickActionCard
            title="Register New Student"
            description="Manage admissions and student class allocations."
            icon={UserPlus}
            onClick={() => navigate('/principal/students')}
            badge="Students"
          />
          <QuickActionCard
            title="Publish School Notice"
            description="Broadcast announcements to teachers, students, and parents."
            icon={BellRing}
            onClick={() => navigate('/principal/notices')}
            badge="Notices"
          />
          <QuickActionCard
            title="Manage School Events"
            description="Schedule and publish school calendar events."
            icon={Calendar}
            onClick={() => navigate('/principal/events')}
            badge="Events"
          />
          <QuickActionCard
            title="Institutional Reports"
            description="View attendance, fee, exam, and audit log reports."
            icon={FileText}
            onClick={() => navigate('/principal/reports')}
            badge="Reports"
          />
        </div>
      </div>

      {/* Bottom Grid: Recent Activity & Upcoming Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {recentActivities.length === 0 ? (
          <Card className="p-6 border border-[#E2E8F0]">
            <EmptyState title="No Recent Audit Activities" message="Operational audit logs will appear here." icon={Award} />
          </Card>
        ) : (
          <RecentActivity activities={recentActivities} title="Recent Audit Activities" />
        )}

        <Card className="p-6 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <h3 className="text-base font-bold text-[#1E293B]">Upcoming Published Events</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/principal/events')}>
              View Calendar
            </Button>
          </div>

          {upcomingEvents.length === 0 ? (
            <EmptyState title="No Upcoming Events" message="Publish an event to display it on the school calendar." icon={Calendar} />
          ) : (
            <div className="space-y-3.5">
              {upcomingEvents.map((event) => (
                <div
                  key={event.id}
                  onClick={() => navigate('/principal/events')}
                  className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start justify-between gap-3 cursor-pointer hover:border-[#17365D]"
                >
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-[#17365D]">{event.title}</h4>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B]">
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3 text-[#3B82F6]" /> {event.date}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3 text-[#3B82F6]" /> {event.time}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3 text-[#3B82F6]" /> {event.venue}</span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#94A3B8] shrink-0 mt-1" />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
