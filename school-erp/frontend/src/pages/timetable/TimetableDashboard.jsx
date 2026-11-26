import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table2,
  Building2,
  Users,
  Clock,
  Printer,
  Plus,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Layers,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import { timetableService } from '../../services/timetableService';
import { academicService } from '../../services/academicService';

export default function TimetableDashboard() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const [sumRes, secRes] = await Promise.all([
        timetableService.getDashboardSummary(),
        academicService.getSections({ page_size: 100 }),
      ]);
      setSummary(sumRes);
      setSections(secRes.results || secRes);
    } catch (err) {
      console.error('Failed to load timetable dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <DashboardLayout>
      <PageHeader
        title="Timetable & Curriculum Schedules"
        subtitle="School-wide master timetable orchestration, conflict-free faculty deployment, and section scheduling."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Timetable' }]}
        badge="Master Schedule"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Plus}
            onClick={() => navigate('/principal/timetable/editor')}
          >
            Launch Schedule Editor
          </Button>
        }
      />

      {loading || !summary ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading master timetable statistics..." />
        </div>
      ) : (
        <>
          {/* Top 4 Summary Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard
              title="Total Scheduled Periods"
              value={summary.total_entries}
              subtitle="Active timetable slots"
              icon={Table2}
              iconColor="text-[#17365D]"
              iconBg="bg-[#17365D]/10"
            />
            <StatCard
              title="Sections Configured"
              value={summary.scheduled_classes_count}
              subtitle="Active cohort schedules"
              icon={Building2}
              iconColor="text-[#245A81]"
              iconBg="bg-[#245A81]/10"
            />
            <StatCard
              title="Faculty Deployed"
              value={summary.assigned_teachers_count}
              subtitle="Teaching in timetable"
              icon={Users}
              iconColor="text-[#16A34A]"
              iconBg="bg-[#16A34A]/10"
            />
            <StatCard
              title="Breaks & Recesses"
              value={summary.break_periods_count}
              subtitle="Lunch and recess slots"
              icon={Clock}
              iconColor="text-[#3B82F6]"
              iconBg="bg-[#3B82F6]/10"
            />
          </div>

          {/* Section Master Roster Table */}
          <Card className="p-6 border border-[#E2E8F0]">
            <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F9] mb-4">
              <div>
                <h3 className="text-base font-bold text-[#1E293B]">Academic Cohort Schedules</h3>
                <p className="text-xs text-[#64748B]">
                  Select any class section to view, edit or print their weekly schedule.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={Sparkles}
                onClick={() => navigate('/principal/timetable/editor')}
              >
                Visual Matrix Editor
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="py-3 px-4">Class & Section</th>
                    <th className="py-3 px-4">Academic Year</th>
                    <th className="py-3 px-4">Class Supervisor</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {sections && sections.length > 0 ? (
                    sections.map((sec) => (
                      <tr key={sec.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#1E293B]">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#3B82F6]" />
                            <span>
                              {sec.academic_class_name} - {sec.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#64748B]">
                          {sec.academic_year_name || '2026-2027'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#1E293B]">
                          {sec.class_teacher_name || 'Not assigned'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            variant="primary"
                            size="sm"
                            icon={ArrowRight}
                            onClick={() =>
                              navigate(`/principal/timetable/editor?section_id=${sec.id}`)
                            }
                          >
                            Manage Timetable
                          </Button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-[#94A3B8]">
                        No class sections configured.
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
