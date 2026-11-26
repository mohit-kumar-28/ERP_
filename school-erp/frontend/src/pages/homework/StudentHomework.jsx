import React, { useState, useEffect } from 'react';
import {
  BookMarked,
  Clock,
  CheckCircle2,
  Award,
  AlertCircle,
  Paperclip,
  Upload,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import HomeworkCard from '../../components/homework/HomeworkCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import SubmissionStatusBadge from '../../components/homework/SubmissionStatusBadge';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { homeworkService } from '../../services/homeworkService';
import { academicService } from '../../services/academicService';

export default function StudentHomework() {
  const [homeworks, setHomeworks] = useState([]);
  const [summary, setSummary] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Submission / View Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeHomework, setActiveHomework] = useState(null);
  const [textResponse, setTextResponse] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    academicService
      .getSubjects({ page_size: 100 })
      .then((res) => setSubjects(res.results || res))
      .catch(() => {});
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [hwRes, sumRes] = await Promise.all([
        homeworkService.getAll({
          search: searchQuery || undefined,
          subject: selectedSubject || undefined,
        }),
        homeworkService.getStudentSummary(),
      ]);
      setHomeworks(hwRes.results || hwRes);
      setSummary(sumRes);
    } catch (err) {
      showToast('Failed to load homework assignments.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [searchQuery, selectedSubject]);

  const filteredHomeworks = homeworks.filter((hw) => {
    if (!statusFilter) return true;
    const st = hw.my_submission?.status || 'PENDING';
    return st === statusFilter;
  });

  const handleOpenModal = (hw) => {
    setActiveHomework(hw);
    setTextResponse(hw.my_submission?.text_response || '');
    setAttachmentFile(null);
    setSubmitError('');
    setIsModalOpen(true);
  };

  const handleSubmitWork = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      if (textResponse.trim()) {
        formData.append('text_response', textResponse.trim());
      }
      if (attachmentFile) {
        formData.append('attachment', attachmentFile);
      }

      const existingSub = activeHomework.my_submission;
      if (existingSub && existingSub.id) {
        await homeworkService.updateSubmission(existingSub.id, formData);
        showToast('Homework resubmitted successfully.');
      } else {
        formData.append('homework', activeHomework.id);
        await homeworkService.submitWork(formData);
        showToast('Homework submitted successfully.');
      }

      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      const errData = err.response?.data;
      if (typeof errData === 'string') setSubmitError(errData);
      else if (errData?.non_field_errors) setSubmitError(errData.non_field_errors[0]);
      else if (errData?.attachment) setSubmitError(errData.attachment[0]);
      else if (errData?.detail) setSubmitError(errData.detail);
      else setSubmitError('Failed to submit homework. Check allowed formats and deadline.');
    } finally {
      setSubmitting(false);
    }
  };

  const mySub = activeHomework?.my_submission;
  const hasExistingSub = Boolean(mySub && mySub.id);
  const canEditOrResubmit =
    !hasExistingSub ||
    mySub?.resubmission_requested ||
    (activeHomework?.allow_resubmission && mySub?.status !== 'REVIEWED');

  return (
    <DashboardLayout>
      <PageHeader
        title="My Homework & Assignments"
        subtitle="View assigned tasks, download reference materials, submit responses, and track teacher feedback."
        breadcrumbs={[{ label: 'Student', path: '/student/dashboard' }, { label: 'Homework' }]}
        badge="Student Portal"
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

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="Total Assigned"
            value={summary.total}
            subtitle="Active tasks"
            icon={BookMarked}
            iconColor="text-[#17365D]"
            iconBg="bg-[#17365D]/10"
          />
          <StatCard
            title="Pending Tasks"
            value={summary.pending}
            subtitle="Awaiting submission"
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
            title="Reviewed & Graded"
            value={summary.reviewed}
            subtitle="Feedback available"
            icon={Award}
            iconColor="text-[#16A34A]"
            iconBg="bg-[#16A34A]/10"
          />
        </div>
      )}

      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search homework by title..."
          />
          <FilterDropdown
            value={selectedSubject}
            onChange={setSelectedSubject}
            options={subjects.map((sub) => ({ value: sub.id, label: sub.name }))}
            placeholder="All Subjects"
          />
          <FilterDropdown
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'PENDING', label: 'Pending' },
              { value: 'SUBMITTED', label: 'Submitted' },
              { value: 'LATE', label: 'Late' },
              { value: 'REVIEWED', label: 'Reviewed' },
            ]}
            placeholder="All Statuses"
          />
        </div>
      </Card>

      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading your assignments..." />
        </div>
      ) : filteredHomeworks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center text-xs text-[#94A3B8]">
          No homework assignments found matching your filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHomeworks.map((hw) => (
            <HomeworkCard
              key={hw.id}
              homework={hw}
              role="STUDENT"
              onViewDetails={handleOpenModal}
              onSubmitWork={handleOpenModal}
            />
          ))}
        </div>
      )}

      {/* Student Assignment & Submission Modal */}
      {isModalOpen && activeHomework && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#17365D]">{activeHomework.title}</h3>
                <p className="text-xs text-[#64748B]">
                  {activeHomework.subject_name} • Due: {formatIndianDate(activeHomework.due_date)} • Max Marks: {activeHomework.max_marks}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Assignment Prompt */}
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-wider text-[#64748B]">Assignment Details</span>
                  {mySub && (
                    <SubmissionStatusBadge
                      status={mySub.status}
                      resubmissionRequested={mySub.resubmission_requested}
                    />
                  )}
                </div>
                <p className="text-sm text-[#1E293B] whitespace-pre-wrap">{activeHomework.description}</p>
                {activeHomework.instructions && (
                  <p className="text-xs text-[#B45309] bg-amber-50 p-2.5 rounded-lg border border-amber-100">
                    <span className="font-bold">Instructions:</span> {activeHomework.instructions}
                  </p>
                )}
                {activeHomework.attachment && (
                  <a
                    href={activeHomework.attachment}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3B82F6] hover:underline pt-1"
                  >
                    <Paperclip className="w-3.5 h-3.5" /> Download Teacher Reference File
                  </a>
                )}
              </div>

              {/* Marks & Feedback if Reviewed or Resubmission Requested */}
              {mySub && (mySub.status === 'REVIEWED' || mySub.teacher_feedback) && (
                <div className="p-4 rounded-xl bg-green-50 border border-green-200 text-xs space-y-1.5">
                  {mySub.marks_obtained !== null && (
                    <div className="flex items-center justify-between text-sm font-bold text-[#17365D]">
                      <span>Marks Awarded:</span>
                      <span className="text-[#16A34A]">
                        {mySub.marks_obtained} / {activeHomework.max_marks}
                      </span>
                    </div>
                  )}
                  {mySub.teacher_feedback && (
                    <div className="text-[#1E293B]">
                      <span className="font-bold">Teacher Feedback:</span> {mySub.teacher_feedback}
                    </div>
                  )}
                </div>
              )}

              {/* Submission Form */}
              {canEditOrResubmit ? (
                <form onSubmit={handleSubmitWork} className="space-y-4">
                  {submitError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] font-medium">
                      {submitError}
                    </div>
                  )}

                  {activeHomework.allow_text_submission && (
                    <div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                        Your Written Response
                      </label>
                      <textarea
                        rows={4}
                        value={textResponse}
                        onChange={(e) => setTextResponse(e.target.value)}
                        placeholder="Type your assignment answer here..."
                        className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                      />
                    </div>
                  )}

                  {activeHomework.allow_file_submission && (
                    <div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                        Upload Assignment File (PDF, Doc, Image, Max 10MB)
                      </label>
                      <input
                        type="file"
                        onChange={(e) => setAttachmentFile(e.target.files[0])}
                        className="w-full text-xs text-[#64748B] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#17365D]/10 file:text-[#17365D]"
                      />
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                    <Button variant="secondary" size="md" type="button" onClick={() => setIsModalOpen(false)}>
                      Close
                    </Button>
                    <Button variant="primary" size="md" type="submit" icon={Upload} disabled={submitting}>
                      {submitting
                        ? 'Submitting...'
                        : hasExistingSub
                        ? 'Update / Resubmit'
                        : 'Submit Assignment'}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-white border border-[#E2E8F0]">
                    <span className="font-bold text-[#64748B] block mb-1">Your Submitted Response:</span>
                    <p className="text-[#1E293B] whitespace-pre-wrap">{mySub?.text_response || 'File attached'}</p>
                    {mySub?.attachment && (
                      <a
                        href={mySub.attachment}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#3B82F6] font-bold mt-2 hover:underline"
                      >
                        <Paperclip className="w-3.5 h-3.5" /> View Your Uploaded File
                      </a>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <Button variant="secondary" size="md" onClick={() => setIsModalOpen(false)}>
                      Close
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
