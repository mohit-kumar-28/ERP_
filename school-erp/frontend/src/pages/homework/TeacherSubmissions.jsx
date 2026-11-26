import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Paperclip,
  RefreshCw,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import DataTable from '../../components/common/DataTable';
import FilterDropdown from '../../components/common/FilterDropdown';
import SearchBar from '../../components/common/SearchBar';
import SubmissionStatusBadge from '../../components/homework/SubmissionStatusBadge';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import { homeworkService } from '../../services/homeworkService';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';
import { useAuth } from '../../context/AuthContext';

export default function TeacherSubmissions() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPrincipal = user?.role === 'PRINCIPAL';
  const homeworkId = searchParams.get('homework_id');

  const [homework, setHomework] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Grading Modal State
  const [isGradeOpen, setIsGradeOpen] = useState(false);
  const [activeSub, setActiveSub] = useState(null);
  const [marksInput, setMarksInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [gradeError, setGradeError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const params = {
        homework: homeworkId || undefined,
        status: statusFilter || undefined,
        search: searchQuery || undefined,
      };
      const [subRes, hwRes] = await Promise.all([
        homeworkService.getSubmissions(params),
        homeworkId ? homeworkService.getById(homeworkId) : Promise.resolve(null),
      ]);
      setSubmissions(subRes.results || subRes);
      if (hwRes) setHomework(hwRes);
    } catch (err) {
      showToast('Failed to load submissions.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [homeworkId, statusFilter, searchQuery]);

  const handleOpenGrade = (sub) => {
    setActiveSub(sub);
    setMarksInput(sub.marks_obtained !== null ? String(sub.marks_obtained) : '');
    setFeedbackInput(sub.teacher_feedback || '');
    setGradeError('');
    setIsGradeOpen(true);
  };

  const handlePublishGrade = async (e) => {
    e.preventDefault();
    setGradeError('');
    setSubmitting(true);
    try {
      await homeworkService.reviewSubmission(activeSub.id, {
        marks_obtained: Number(marksInput),
        teacher_feedback: feedbackInput,
      });
      showToast('Submission graded and notifications published.');
      setIsGradeOpen(false);
      loadData();
    } catch (err) {
      const msg =
        err.response?.data?.marks_obtained?.[0] ||
        err.response?.data?.detail ||
        'Failed to publish grade.';
      setGradeError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestResubmission = async () => {
    if (!feedbackInput.trim()) {
      setGradeError('Please enter feedback explaining why resubmission is required.');
      return;
    }
    setGradeError('');
    setSubmitting(true);
    try {
      await homeworkService.requestResubmission(activeSub.id, {
        teacher_feedback: feedbackInput.trim(),
      });
      showToast('Resubmission requested and student notified.');
      setIsGradeOpen(false);
      loadData();
    } catch (err) {
      setGradeError('Failed to request resubmission.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'admission_number',
      label: 'Admission No',
      render: (val) => (
        <span className="font-mono text-xs font-bold text-[#17365D] bg-[#17365D]/10 px-2 py-0.5 rounded">
          {val}
        </span>
      ),
    },
    {
      key: 'student_name',
      label: 'Student Name',
      render: (val) => <span className="font-semibold text-sm text-[#1E293B]">{val}</span>,
    },
    {
      key: 'submitted_at',
      label: 'Submitted On',
      render: (val) => (
        <span className="text-xs text-[#64748B]">{formatIndianDate(val)}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val, row) => (
        <SubmissionStatusBadge status={val} resubmissionRequested={row.resubmission_requested} />
      ),
    },
    {
      key: 'marks_obtained',
      label: 'Marks',
      render: (val, row) =>
        val !== null ? (
          <span className="font-bold text-xs text-[#17365D]">
            {val} / {row.homework_max_marks}
          </span>
        ) : (
          <span className="text-xs text-[#94A3B8]">—</span>
        ),
    },
    {
      key: 'actions',
      label: 'Evaluation',
      cellClassName: 'text-right',
      render: (_, row) => (
        <Button variant="primary" size="sm" icon={Award} onClick={() => handleOpenGrade(row)}>
          {row.status === 'REVIEWED' ? 'Update Grade' : 'Review & Grade'}
        </Button>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title={homework ? `Submissions: ${homework.title}` : 'Homework Submissions'}
        subtitle={
          homework
            ? `${homework.subject_name} • ${homework.class_section_name} • Max Marks: ${homework.max_marks}`
            : 'Review and evaluate student assignment submissions.'
        }
        breadcrumbs={[
          { label: isPrincipal ? 'Principal' : 'Teacher', path: isPrincipal ? '/principal/dashboard' : '/teacher/dashboard' },
          { label: 'Homework', path: isPrincipal ? '/principal/homework' : '/teacher/homework' },
          { label: 'Submissions' },
        ]}
        badge="Evaluation Desk"
        action={
          <Button
            variant="secondary"
            size="md"
            icon={ArrowLeft}
            onClick={() => navigate(isPrincipal ? '/principal/homework' : '/teacher/homework')}
          >
            Back to Homework
          </Button>
        }
      />

      {toastMessage && (
        <div
          className={`mb-6 p-4 rounded-2xl text-white flex items-center justify-between text-xs animate-in fade-in ${
            toastMessage.type === 'error' ? 'bg-[#DC2626]' : 'bg-[#17365D]'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{toastMessage.message}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search by student name or admission no..."
          />
          <FilterDropdown
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'SUBMITTED', label: 'Submitted' },
              { value: 'LATE', label: 'Late' },
              { value: 'REVIEWED', label: 'Reviewed' },
            ]}
            placeholder="All Submission Statuses"
          />
        </div>
      </Card>

      <DataTable
        columns={columns}
        data={submissions}
        loading={loading}
        emptyTitle="No Submissions Yet"
        emptyMessage="Students have not turned in submissions for this assignment yet."
      />

      {/* Grading & Review Modal */}
      {isGradeOpen && activeSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#17365D]">Evaluate Submission</h3>
                <p className="text-xs text-[#64748B]">
                  {activeSub.student_name} ({activeSub.admission_number}) • Attempt #{activeSub.submission_count}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsGradeOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePublishGrade} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {gradeError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] font-medium">
                  {gradeError}
                </div>
              )}

              {/* Student Response */}
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Student Response
                </h4>
                {activeSub.text_response ? (
                  <p className="text-sm text-[#1E293B] whitespace-pre-wrap">{activeSub.text_response}</p>
                ) : (
                  <p className="text-xs text-[#94A3B8] italic">No text response provided.</p>
                )}

                {activeSub.attachment && (
                  <a
                    href={activeSub.attachment}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B82F6] hover:underline"
                  >
                    <Paperclip className="w-3.5 h-3.5" /> View / Download Student Attachment
                  </a>
                )}

                {activeSub.previous_response_note && (
                  <div className="pt-2 border-t border-[#E2E8F0] text-[11px] text-[#64748B]">
                    <span className="font-semibold">Previous Attempt:</span> {activeSub.previous_response_note}
                  </div>
                )}
              </div>

              <Input
                label={`Marks Obtained (Max: ${activeSub.homework_max_marks})`}
                type="number"
                step="0.5"
                min={0}
                max={activeSub.homework_max_marks}
                required
                value={marksInput}
                onChange={(e) => setMarksInput(e.target.value)}
                placeholder={`0 to ${activeSub.homework_max_marks}`}
              />

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Teacher Feedback
                </label>
                <textarea
                  rows={3}
                  value={feedbackInput}
                  onChange={(e) => setFeedbackInput(e.target.value)}
                  placeholder="Constructive remarks, corrections, or praise..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#E2E8F0]">
                <Button
                  variant="outline"
                  size="md"
                  type="button"
                  icon={RefreshCw}
                  onClick={handleRequestResubmission}
                  disabled={submitting}
                >
                  Request Resubmission
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="md"
                    type="button"
                    onClick={() => setIsGradeOpen(false)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button variant="primary" size="md" type="submit" disabled={submitting}>
                    {submitting ? 'Publishing...' : 'Publish Grade'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
