import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  BookOpen,
  Clock,
  BookMarked,
  Award,
  Bell,
  Calendar,
  MapPin,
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

export default function TeacherDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        const metrics = await dashboardService.getTeacherMetrics();
        setData(metrics);
      } catch (err) {
        setError(err.response?.data?.detail || 'Failed to load teacher dashboard.');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [user]);

  if (loading) {
    return (
      <DashboardLayout>
        <LoadingState message="Loading your teaching timetable and class rosters..." />
      </DashboardLayout>
    );
  }

  if (error || !data) {
    return (
      <DashboardLayout>
        <EmptyState title="Dashboard Unavailable" message={error || 'Unable to load teacher data.'} icon={Building2} />
      </DashboardLayout>
    );
  }

  const { stats, todaySchedule, assignedClasses, recentHomework, upcomingExams, upcomingEvents = [], notices } = data;

  return (
    <DashboardLayout>
      <PageHeader
        title="Faculty Academic Workspace"
        subtitle={`Welcome, ${user?.full_name || user?.username}. Manage your allocated classes, attendance, and homework.`}
        breadcrumbs={[{ label: 'Teacher' }, { label: 'Dashboard' }]}
        badge="Live Classroom Data"
        badgeColor="bg-[#245A81] text-white"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <StatCard
          title="Assigned Classes"
          value={stats.assignedClasses ?? 0}
          subtitle={`${stats.todayAttendancePct ?? 0}% Today's Attendance`}
          icon={Building2}
          iconColor="text-[#245A81]"
          iconBg="bg-[#245A81]/10"
        />
        <StatCard
          title="Assigned Subjects"
          value={stats.assignedSubjects ?? 0}
          subtitle="Curriculum Modules"
          icon={BookOpen}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Today's Lessons"
          value={stats.todayPeriods ?? 0}
          subtitle="Periods Scheduled"
          icon={Clock}
          iconColor="text-[#3B82F6]"
          iconBg="bg-[#3B82F6]/10"
        />
        <StatCard
          title="Pending Homework"
          value={stats.pendingHomeworkReviews ?? 0}
          subtitle="Submissions to evaluate"
          icon={BookMarked}
          iconColor="text-[#F59E0B]"
          iconBg="bg-[#F59E0B]/10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card className="p-6 border border-[#E2E8F0] lg:col-span-2">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">Today's Teaching Schedule</h3>
              <p className="text-xs text-[#64748B]">Scheduled periods across assigned classrooms</p>
            </div>
            <span className="text-xs font-semibold text-[#17365D] bg-[#F5F7FB] px-2.5 py-1 rounded-md">
              {todaySchedule.length} Periods Today
            </span>
          </div>

          {todaySchedule.length === 0 ? (
            <EmptyState title="No Periods Scheduled Today" message="Check your weekly timetable for upcoming sessions." icon={Clock} />
          ) : (
            <div className="space-y-3">
              {todaySchedule.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-3.5 rounded-xl border border-[#E2E8F0] bg-white">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#245A81]/10 text-[#245A81] flex flex-col items-center justify-center font-bold text-xs shrink-0">
                      <span>P{item.period}</span>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#1E293B]">{item.subject}</h4>
                      <p className="text-xs text-[#64748B] flex items-center gap-2 mt-0.5">
                        <span>{item.class}</span>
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

        <Card className="p-6 border border-[#E2E8F0] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
              <h3 className="text-base font-bold text-[#1E293B]">Assigned Classes</h3>
              <span className="text-xs text-[#64748B]">Today</span>
            </div>

            {assignedClasses.length === 0 ? (
              <EmptyState title="No Assigned Classes" message="No class sections assigned yet." icon={Building2} />
            ) : (
              <div className="space-y-3">
                {assignedClasses.map((cls) => (
                  <div key={cls.id} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-[#1E293B]">{cls.name}</span>
                      {cls.isClassTeacher && (
                        <span className="text-[10px] font-bold text-[#17365D] bg-[#17365D]/10 px-2 py-0.5 rounded">
                          Class Teacher
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#64748B]">
                      <span>{cls.studentsCount} Students</span>
                      <button
                        onClick={() => navigate('/teacher/attendance')}
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded cursor-pointer ${
                          cls.attendanceTaken
                            ? 'bg-[#16A34A]/10 text-[#16A34A]'
                            : 'bg-[#DC2626]/10 text-[#DC2626]'
                        }`}
                      >
                        {cls.attendanceTaken ? '✓ Taken' : 'Mark Attendance'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <h3 className="text-base font-bold text-[#1E293B]">Recent Homework Assignments</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/teacher/homework')}>
              Manage Homework
            </Button>
          </div>
          {recentHomework.length === 0 ? (
            <EmptyState title="No Homework Assigned" message="Create homework assignments for your classes." icon={BookMarked} />
          ) : (
            <div className="space-y-3">
              {recentHomework.map((hw) => (
                <div key={hw.id} className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-start justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#17365D]">{hw.title}</h4>
                    <p className="text-xs text-[#64748B] mt-0.5">{hw.class} • Due: {hw.due}</p>
                  </div>
                  <span className="text-xs font-bold text-[#16A34A]">{hw.submissions}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <h3 className="text-base font-bold text-[#1E293B]">Upcoming Exams, Events & Notices</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/teacher/events')}>
              Events
            </Button>
          </div>
          {upcomingExams.length === 0 && upcomingEvents.length === 0 && notices.length === 0 ? (
            <EmptyState title="No Upcoming Items" message="No upcoming exams, events, or notices." icon={Calendar} />
          ) : (
            <div className="space-y-3">
              {upcomingEvents.map((ev) => (
                <div key={`ev-${ev.id}`} className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-[#3B82F6] shrink-0" />
                    <span className="text-xs font-semibold text-[#1E293B]">{ev.title}</span>
                  </div>
                  <span className="text-[11px] text-[#64748B] shrink-0">{ev.date}</span>
                </div>
              ))}
              {notices.map((n) => (
                <div key={`n-${n.id}`} className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-[#F59E0B] shrink-0" />
                    <span className="text-xs font-semibold text-[#1E293B]">{n.title}</span>
                  </div>
                  <span className="text-[11px] text-[#94A3B8] shrink-0">{n.date}</span>
                </div>
              ))}
              {upcomingExams.map((ex) => (
                <div key={`ex-${ex.id}`} className="p-3 rounded-xl bg-[#F5F7FB] border border-[#E2E8F0] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Award className="w-4 h-4 text-[#17365D] shrink-0" />
                    <span className="text-xs font-bold text-[#17365D]">{ex.subject} ({ex.class})</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#17365D]">{ex.date}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
