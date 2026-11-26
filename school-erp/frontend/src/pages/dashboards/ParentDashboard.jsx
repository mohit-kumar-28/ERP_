import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  CalendarCheck,
  BookMarked,
  Award,
  CreditCard,
  Bus,
  Clock,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import EmptyState from '../../components/dashboard/EmptyState';
import LoadingState from '../../components/dashboard/LoadingState';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { dashboardService } from '../../services/dashboardService';
import { useAuth } from '../../context/AuthContext';

export default function ParentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [childrenList, setChildrenList] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [childData, setChildData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchChildren = async () => {
      try {
        let kids = user?.linked_children;
        if (!kids || kids.length === 0) {
          kids = await dashboardService.getParentChildren();
        }
        const validKids = kids || [];
        setChildrenList(validKids);
        if (validKids.length > 0) {
          setSelectedChildId(validKids[0].id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        setError(err.response?.data?.detail || 'Unable to load linked children.');
        setLoading(false);
      }
    };
    fetchChildren();
  }, [user]);

  useEffect(() => {
    if (!selectedChildId) return;

    const loadChildMetrics = async () => {
      setLoading(true);
      setError('');
      try {
        const data = await dashboardService.getParentChildMetrics(selectedChildId);
        setChildData(data);
      } catch (err) {
        setError(err.response?.data?.detail || 'Failed to load child metrics.');
      } finally {
        setLoading(false);
      }
    };
    loadChildMetrics();
  }, [selectedChildId]);

  if (loading) {
    return (
      <DashboardLayout>
        <LoadingState message="Loading linked child academic records..." />
      </DashboardLayout>
    );
  }

  if (childrenList.length === 0) {
    return (
      <DashboardLayout>
        <PageHeader
          title="Parent & Guardian Portal"
          subtitle="Monitor your linked children's attendance, fees, homework, events, and published results."
          breadcrumbs={[{ label: 'Parent' }, { label: 'Dashboard' }]}
        />
        <EmptyState
          title="No Linked Children Found"
          message="No student records are currently linked to your parent account. Please contact the school administration."
          icon={Users}
        />
      </DashboardLayout>
    );
  }

  const selectedChild = childrenList.find((c) => c.id === selectedChildId) || childrenList[0];

  return (
    <DashboardLayout>
      <PageHeader
        title="Parent & Guardian Portal"
        subtitle="Observe your linked children's daily attendance, academic results, fee status, events, and bus routes."
        breadcrumbs={[{ label: 'Parent' }, { label: 'Dashboard' }]}
        badge="Linked Children View"
        badgeColor="bg-[#059669] text-white"
        actions={
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-[#E2E8F0] shadow-sm">
            <Users className="w-4 h-4 text-[#059669]" />
            <label htmlFor="child-selector" className="text-xs font-bold text-[#1E293B]">
              Viewing Child:
            </label>
            <select
              id="child-selector"
              value={selectedChildId || ''}
              onChange={(e) => setSelectedChildId(Number(e.target.value))}
              className="bg-transparent text-xs font-semibold text-[#17365D] outline-none cursor-pointer pr-2"
            >
              {childrenList.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.full_name} ({child.class_section})
                </option>
              ))}
            </select>
          </div>
        }
      />

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="mb-8 p-4 sm:p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#059669]/10 text-[#059669] flex items-center justify-center font-bold text-base shrink-0">
            {selectedChild?.full_name?.charAt(0) || 'C'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-[#1E293B]">{selectedChild?.full_name}</h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#059669]/10 text-[#059669]">
                {selectedChild?.relationship || 'Ward'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">
              Admission: <span className="font-semibold text-[#1E293B]">{selectedChild?.admission_number}</span> • Class:{' '}
              <span className="font-semibold text-[#1E293B]">{selectedChild?.class_section}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-[#16A34A] bg-[#16A34A]/5 px-3 py-1.5 rounded-xl border border-[#16A34A]/20">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Parent Identity Verified • Scoped Strictly to Linked Children</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <StatCard
          title="Attendance Rate"
          value={childData?.stats?.attendancePercentage || '0%'}
          subtitle={childData?.stats?.daysPresent || '0 / 0 Days'}
          icon={CalendarCheck}
          iconColor="text-[#16A34A]"
          iconBg="bg-[#16A34A]/10"
        />
        <StatCard
          title="Pending Homework"
          value={childData?.stats?.pendingHomework ?? 0}
          subtitle="Active Deadlines"
          icon={BookMarked}
          iconColor="text-[#F59E0B]"
          iconBg="bg-[#F59E0B]/10"
        />
        <StatCard
          title="Upcoming Exams"
          value={childData?.stats?.upcomingExams ?? 0}
          subtitle="Scheduled Papers"
          icon={Award}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Outstanding Fees"
          value={childData?.stats?.outstandingFee || '₹0.00'}
          subtitle={childData?.feeStatus?.status || 'No Invoices'}
          icon={CreditCard}
          iconColor="text-[#059669]"
          iconBg="bg-[#059669]/10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card className="p-6 border border-[#E2E8F0] lg:col-span-2">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">Today's Classroom Timetable</h3>
              <p className="text-xs text-[#64748B]">Scheduled instruction for {selectedChild?.full_name}</p>
            </div>
          </div>

          {!childData?.todaySchedule?.length ? (
            <EmptyState title="No Classes Scheduled Today" message="No timetable periods found for today." icon={Clock} />
          ) : (
            <div className="space-y-3">
              {childData.todaySchedule.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-3.5 rounded-xl border border-[#E2E8F0] bg-white">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#059669]/10 text-[#059669] flex flex-col items-center justify-center font-bold text-xs shrink-0">
                      <span>P{item.period}</span>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#1E293B]">{item.subject}</h4>
                      <p className="text-xs text-[#64748B] mt-0.5">Instructor: {item.teacher}</p>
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
            <h3 className="text-base font-bold text-[#1E293B]">Designated Transport</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/parent/transport')}>
              Details
            </Button>
          </div>

          {!childData?.transportInfo ? (
            <EmptyState title="No Transport Assigned" message="This student is not currently enrolled in school transport." icon={Bus} />
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Route:</span>
                  <span className="font-bold text-[#1E293B]">{childData.transportInfo.route}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Vehicle:</span>
                  <span className="font-semibold text-[#17365D]">{childData.transportInfo.busNumber}</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F7FB] border border-[#E2E8F0] space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#17365D]">Pickup / Drop Stop:</div>
                <p className="font-medium text-[#1E293B]">{childData.transportInfo.pickupStop}</p>
                <div className="flex justify-between text-[11px] text-[#64748B] pt-1">
                  <span>Morning: {childData.transportInfo.morningTime}</span>
                  <span>Evening: {childData.transportInfo.eveningTime}</span>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 border border-[#E2E8F0]">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F1F5F9]">
            <h3 className="text-base font-bold text-[#1E293B]">Published Examination Grades</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/parent/examinations')}>
              Report Card
            </Button>
          </div>

          {!childData?.recentExamGrades?.length ? (
            <EmptyState title="No Published Grades" message="Published examination results will appear here." icon={Award} />
          ) : (
            <div className="space-y-3">
              {childData.recentExamGrades.map((res, idx) => (
                <div key={idx} className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#1E293B]">{res.subject}</h4>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">{res.exam}</p>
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
            <h3 className="text-base font-bold text-[#1E293B]">Upcoming Events & Homework</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/parent/events')}>
              Calendar
            </Button>
          </div>

          {!childData?.upcomingEvents?.length && !childData?.homeworkUpdates?.length ? (
            <EmptyState title="No Upcoming Events or Homework" message="Nothing scheduled right now." icon={Calendar} />
          ) : (
            <div className="space-y-3">
              {childData?.upcomingEvents?.map((ev) => (
                <div key={`ev-${ev.id}`} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E293B]">{ev.title}</span>
                  <span className="text-[11px] text-[#64748B]">{ev.date}</span>
                </div>
              ))}
              {childData?.homeworkUpdates?.map((hw) => (
                <div key={`hw-${hw.id}`} className="p-3 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-[#17365D]">{hw.subject}:</span>{' '}
                    <span className="text-xs text-[#1E293B]">{hw.title}</span>
                  </div>
                  <span className="text-[11px] text-[#64748B]">Due {hw.due}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
