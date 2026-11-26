import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  BookMarked,
  Award,
  TrendingUp,
  Clock,
  Bell,
  MapPin,
  Calendar,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import LoadingState from '../../components/dashboard/LoadingState';
import EmptyState from '../../components/dashboard/EmptyState';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { dashboardService } from '../../services/dashboardService';
import { useAuth } from '../../context/AuthContext';

export default function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        const metrics = await dashboardService.getStudentMetrics();
        setData(metrics);
      } catch (err) {
        setError(err.response?.data?.detail || 'Failed to load student dashboard.');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [user]);

  if (loading) {
    return (
      <DashboardLayout>
        <LoadingState message="Loading your student records, schedule and assignments..." />
      </DashboardLayout>
    );
  }

  if (error || !data) {
    return (
      <DashboardLayout>
        <EmptyState title="Dashboard Unavailable" message={error || 'Unable to load student data.'} icon={CalendarCheck} />
      </DashboardLayout>
    );
  }

  const { stats, todaySchedule, pendingHomework, recentResults, upcomingEvents = [], schoolNotices } = data;

  return (
    <DashboardLayout>
      <PageHeader
        title="Student Academic Portal"
        subtitle={`Welcome, ${user?.full_name || user?.username}. Review your daily schedule, assignments, events, and published grades.`}
        breadcrumbs={[{ label: 'Student' }, { label: 'Dashboard' }]}
        badge="Live Student Data"
        badgeColor="bg-[#3B82F6] text-white"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <StatCard
          title="Attendance Rate"
          value={stats.attendancePercentage || '0%'}
          subtitle={stats.daysPresent || '0 / 0 Days'}
          icon={CalendarCheck}
          iconColor="text-[#16A34A]"
          iconBg="bg-[#16A34A]/10"
        />
        <StatCard
          title="Pending Homework"
          value={stats.pendingHomework ?? 0}
          subtitle="Upcoming Deadlines"
          icon={BookMarked}
          iconColor="text-[#F59E0B]"
          iconBg="bg-[#F59E0B]/10"
        />
        <StatCard
          title="Upcoming Exams"
          value={stats.upcomingExams ?? 0}
          subtitle="Scheduled Papers"
          icon={Award}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Recent Grade Average"
          value={stats.recentGradeAverage || 'N/A'}
          subtitle="Published Results"
          icon={TrendingUp}
          iconColor="text-[#3B82F6]"
          iconBg="bg-[#3B82F6]/10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card className="p-6 border border-[#E2E8F0] lg:col-span-2">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">Today's Academic Timetable</h3>
              <p className="text-xs text-[#64748B]">Your scheduled class periods</p>
            </div>
            <span className="text-xs font-semibold text-[#17365D] bg-[#F5F7FB] px-2.5 py-1 rounded-md">
              {todaySchedule.length} Classes Today
            </span>
          </div>

          {todaySchedule.length === 0 ? (
            <EmptyState title="No Classes Scheduled Today" message="Check your weekly timetable for class timings." icon={Clock} />
          ) : (
            <div className="space-y-3">
              {todaySchedule.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-3.5 rounded-xl border border-[#E2E8F0] bg-white">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#3B82F6]/10 text-[#3B82F6] flex flex-col items-center justify-center font-bold text-xs shrink-0">
                      <span>P{item.period}</span>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#1E293B]">{item.subject}</h4>
                      <p className="text-xs text-[#64748B] flex items-center gap-2 mt-0.5">
                        <span>{item.teacher}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1 text-[#94A3B8]">
                          <MapPin className="w-3 h-3" /> {item.room}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#17365D] bg-[#F8FAFC] px-2.5 py-1 rounded-md border border-[#E2E8F0]">
                    {item.time}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <h3 className="text-base font-bold text-[#1E293B]">Homework Deadlines</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/student/homework')}>
              View All
            </Button>
          </div>

          {pendingHomework.length === 0 ? (
            <EmptyState title="No Pending Homework" message="All upcoming homework deadlines are clear." icon={BookMarked} />
          ) : (
            <div className="space-y-3">
              {pendingHomework.map((hw) => (
                <div key={hw.id} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#17365D]">{hw.subject}</span>
                    <span className="text-[10px] font-semibold text-[#DC2626] bg-white px-2 py-0.5 rounded border border-[#E2E8F0]">
                      {hw.status}
                    </span>
                  </div>
                  <h5 className="text-xs font-medium text-[#1E293B]">{hw.title}</h5>
                  <p className="text-[11px] text-[#64748B] mt-1 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#94A3B8]" /> Due: {hw.due}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <h3 className="text-base font-bold text-[#1E293B]">Published Examination Results</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/student/examinations')}>
              Report Card
            </Button>
          </div>
          {recentResults.length === 0 ? (
            <EmptyState title="No Published Results" message="Your published exam marks will appear here." icon={Award} />
          ) : (
            <div className="space-y-3">
              {recentResults.map((res) => (
                <div key={res.id} className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#1E293B]">{res.subject}</h4>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">{res.exam} • {res.date}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-[#17365D] bg-[#F5F7FB] px-2.5 py-1 rounded-md border border-[#E2E8F0]">
                      {res.marks}
                    </span>
                    <span className="text-xs font-extrabold text-[#16A34A] bg-[#16A34A]/10 px-2.5 py-1 rounded-full">
                      {res.grade}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <h3 className="text-base font-bold text-[#1E293B]">Upcoming Events & Notices</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/student/events')}>
              Calendar
            </Button>
          </div>
          {upcomingEvents.length === 0 && schoolNotices.length === 0 ? (
            <EmptyState title="No Events or Notices" message="There are no upcoming events or notices." icon={Bell} />
          ) : (
            <div className="space-y-3">
              {upcomingEvents.map((ev) => (
                <div key={`ev-${ev.id}`} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#3B82F6] shrink-0" />
                    <span className="text-xs font-semibold text-[#1E293B]">{ev.title}</span>
                  </div>
                  <span className="text-[11px] text-[#64748B] shrink-0">{ev.date}</span>
                </div>
              ))}
              {schoolNotices.map((n) => (
                <div key={`n-${n.id}`} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <span className="text-xs font-semibold text-[#1E293B]">{n.title}</span>
                  </div>
                  <span className="text-[11px] text-[#94A3B8] shrink-0">{n.date}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
