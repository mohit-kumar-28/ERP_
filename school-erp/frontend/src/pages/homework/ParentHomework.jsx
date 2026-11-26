import React, { useState, useEffect } from 'react';
import {
  BookMarked,
  Clock,
  CheckCircle2,
  Award,
  Users,
  Paperclip,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import HomeworkCard from '../../components/homework/HomeworkCard';
import SubmissionStatusBadge from '../../components/homework/SubmissionStatusBadge';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { homeworkService } from '../../services/homeworkService';
import { dashboardService } from '../../services/dashboardService';

export default function ParentHomework() {
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [homeworks, setHomeworks] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [activeHomework, setActiveHomework] = useState(null);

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
        console.error(err);
      }
    };
    fetchChildren();
  }, []);

  useEffect(() => {
    if (!selectedChildId) return;

    const loadChildHomework = async () => {
      try {
        setLoading(true);
        const [hwRes, sumRes] = await Promise.all([
          homeworkService.getAll({ student_id: selectedChildId }),
          homeworkService.getParentSummary({ student_id: selectedChildId }),
        ]);
        setHomeworks(hwRes.results || hwRes);
        setSummary(sumRes);
      } catch (err) {
        console.error('Failed to load child homework', err);
      } finally {
        setLoading(false);
      }
    };
    loadChildHomework();
  }, [selectedChildId]);

  return (
    <DashboardLayout>
      <PageHeader
        title="Children Homework & Submissions"
        subtitle="Monitor assigned classwork, submission deadlines, graded marks, and teacher feedback."
        breadcrumbs={[{ label: 'Parent', path: '/parent/dashboard' }, { label: 'Homework' }]}
        badge="Read-Only Parental Portal"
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
          <LoadingState message="Loading child's homework records..." />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard
              title="Total Assigned"
              value={summary.total}
              subtitle={summary.student_name}
              icon={BookMarked}
              iconColor="text-[#17365D]"
              iconBg="bg-[#17365D]/10"
            />
            <StatCard
              title="Pending Tasks"
              value={summary.pending}
              subtitle="Needs completion"
              icon={Clock}
              iconColor="text-[#F59E0B]"
              iconBg="bg-[#F59E0B]/10"
            />
            <StatCard
              title="Submitted / Late"
              value={summary.submitted + summary.late}
              subtitle={`${summary.late} Late`}
              icon={CheckCircle2}
              iconColor="text-[#3B82F6]"
              iconBg="bg-[#3B82F6]/10"
            />
            <StatCard
              title="Graded & Reviewed"
              value={summary.reviewed}
              subtitle="Marks available"
              icon={Award}
              iconColor="text-[#16A34A]"
              iconBg="bg-[#16A34A]/10"
            />
          </div>

          {homeworks.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center text-xs text-[#94A3B8]">
              No homework assignments posted for this child's class yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {homeworks.map((hw) => (
                <HomeworkCard
                  key={hw.id}
                  homework={hw}
                  role="PARENT"
                  onViewDetails={(item) => {
                    setActiveHomework(item);
                    setIsDetailOpen(true);
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Read-Only Homework & Submission Detail Modal */}
      {isDetailOpen && activeHomework && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#17365D]">{activeHomework.title}</h3>
                <p className="text-xs text-[#64748B]">
                  {activeHomework.subject_name} • Due: {formatIndianDate(activeHomework.due_date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#64748B] uppercase">Submission Status</span>
                <SubmissionStatusBadge
                  status={activeHomework.my_submission?.status || 'PENDING'}
                  resubmissionRequested={activeHomework.my_submission?.resubmission_requested}
                />
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <p className="text-sm text-[#1E293B] whitespace-pre-wrap">{activeHomework.description}</p>
              </div>

              {activeHomework.my_submission?.status === 'REVIEWED' && (
                <div className="p-4 rounded-xl bg-green-50 border border-green-200 space-y-1">
                  <div className="flex justify-between font-bold text-sm text-[#17365D]">
                    <span>Marks Obtained:</span>
                    <span className="text-[#16A34A]">
                      {activeHomework.my_submission.marks_obtained} / {activeHomework.max_marks}
                    </span>
                  </div>
                  {activeHomework.my_submission.teacher_feedback && (
                    <p className="text-[#1E293B]">
                      <span className="font-bold">Teacher Remarks:</span>{' '}
                      {activeHomework.my_submission.teacher_feedback}
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" size="md" onClick={() => setIsDetailOpen(false)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
