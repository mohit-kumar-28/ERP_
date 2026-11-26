import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookMarked,
  Plus,
  FileText,
  CheckCircle2,
  Clock,
  Award,
  AlertCircle,
  Edit2,
  Trash2,
  Paperclip,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import HomeworkCard from '../../components/homework/HomeworkCard';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import DetailDrawer from '../../components/common/DetailDrawer';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { homeworkService } from '../../services/homeworkService';
import { academicService } from '../../services/academicService';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';
import { useAuth } from '../../context/AuthContext';

export default function HomeworkManagement() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPrincipal = user?.role === 'PRINCIPAL';

  const [homeworks, setHomeworks] = useState([]);
  const [summary, setSummary] = useState(null);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');

  // Modals & Drawers
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [activeHomework, setActiveHomework] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    instructions: '',
    section: '',
    subject: '',
    assigned_date: new Date().toISOString().split('T')[0],
    due_date: '',
    max_marks: 100,
    allow_file_submission: true,
    allow_text_submission: true,
    allow_resubmission: false,
    is_published: true,
    attachment: null,
  });

  const [formErrors, setFormErrors] = useState({});
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const [secRes, subRes] = await Promise.all([
          academicService.getSections({ page_size: 100 }),
          academicService.getSubjects({ page_size: 100 }),
        ]);
        setSections(secRes.results || secRes);
        setSubjects(subRes.results || subRes);
      } catch (err) {
        console.error(err);
      }
    };
    fetchMeta();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchQuery || undefined,
        section: selectedSection || undefined,
        subject: selectedSubject || undefined,
      };
      const [hwRes, sumRes] = await Promise.all([
        homeworkService.getAll(params),
        isPrincipal ? homeworkService.getPrincipalSummary() : homeworkService.getTeacherSummary(),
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
  }, [searchQuery, selectedSection, selectedSubject]);

  const handleOpenCreate = () => {
    setActiveHomework(null);
    setFormErrors({});
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 3);
    setFormData({
      title: '',
      description: '',
      instructions: '',
      section: sections[0]?.id || '',
      subject: subjects[0]?.id || '',
      assigned_date: new Date().toISOString().split('T')[0],
      due_date: nextWeek.toISOString().split('T')[0],
      max_marks: 50,
      allow_file_submission: true,
      allow_text_submission: true,
      allow_resubmission: false,
      is_published: true,
      attachment: null,
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (hw) => {
    setActiveHomework(hw);
    setFormErrors({});
    setFormData({
      title: hw.title,
      description: hw.description,
      instructions: hw.instructions || '',
      section: hw.section,
      subject: hw.subject,
      assigned_date: hw.assigned_date,
      due_date: hw.due_date,
      max_marks: hw.max_marks,
      allow_file_submission: hw.allow_file_submission,
      allow_text_submission: hw.allow_text_submission,
      allow_resubmission: hw.allow_resubmission,
      is_published: hw.is_published,
      attachment: null,
    });
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setActionLoading(true);

    try {
      const payload = new FormData();
      payload.append('title', formData.title.trim());
      payload.append('description', formData.description.trim());
      payload.append('instructions', formData.instructions.trim());
      payload.append('section', formData.section);
      payload.append('subject', formData.subject);
      payload.append('assigned_date', formData.assigned_date);
      payload.append('due_date', formData.due_date);
      payload.append('max_marks', formData.max_marks);
      payload.append('allow_file_submission', formData.allow_file_submission);
      payload.append('allow_text_submission', formData.allow_text_submission);
      payload.append('allow_resubmission', formData.allow_resubmission);
      payload.append('is_published', formData.is_published);
      if (formData.attachment) {
        payload.append('attachment', formData.attachment);
      }

      if (!activeHomework) {
        await homeworkService.create(payload);
        showToast('Homework assignment created and students notified.');
      } else {
        await homeworkService.update(activeHomework.id, payload);
        showToast('Homework assignment updated successfully.');
      }

      setIsFormOpen(false);
      fetchData();
    } catch (err) {
      if (err.response?.data) {
        setFormErrors(err.response.data);
      } else {
        showToast('Failed to save homework assignment.', 'error');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeHomework) return;
    setActionLoading(true);
    try {
      await homeworkService.delete(activeHomework.id);
      showToast('Homework assignment deleted.');
      setIsDeleteOpen(false);
      fetchData();
    } catch (err) {
      showToast('Failed to delete homework assignment.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <PageHeader
        title="Homework & Assignment Management"
        subtitle="Create subject assignments, distribute study materials, track submission rates, and grade student work."
        breadcrumbs={[
          { label: isPrincipal ? 'Principal' : 'Teacher', path: isPrincipal ? '/principal/dashboard' : '/teacher/dashboard' },
          { label: 'Homework' },
        ]}
        badge={isPrincipal ? 'School-Wide Oversight' : 'Faculty Assignments'}
        action={
          !isPrincipal && (
            <Button variant="primary" size="md" icon={Plus} onClick={handleOpenCreate}>
              Assign Homework
            </Button>
          )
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

      {/* Top Stat Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="Active Assignments"
            value={isPrincipal ? summary.total_active_assignments : summary.total_assignments}
            subtitle="Published tasks"
            icon={BookMarked}
            iconColor="text-[#17365D]"
            iconBg="bg-[#17365D]/10"
          />
          <StatCard
            title="Total Submissions"
            value={summary.total_submissions}
            subtitle="Student responses"
            icon={FileText}
            iconColor="text-[#245A81]"
            iconBg="bg-[#245A81]/10"
          />
          <StatCard
            title={isPrincipal ? 'Late Submissions' : 'Pending Reviews'}
            value={isPrincipal ? summary.late_count : summary.pending_reviews}
            subtitle={isPrincipal ? 'Past due date' : 'Awaiting grading'}
            icon={Clock}
            iconColor="text-[#F59E0B]"
            iconBg="bg-[#F59E0B]/10"
          />
          <StatCard
            title="Reviewed & Graded"
            value={isPrincipal ? summary.reviewed_count : summary.reviewed}
            subtitle="Feedback published"
            icon={Award}
            iconColor="text-[#16A34A]"
            iconBg="bg-[#16A34A]/10"
          />
        </div>
      )}

      {/* Filters Toolbar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search assignments by title, subject..."
          />
          <FilterDropdown
            value={selectedSection}
            onChange={setSelectedSection}
            options={sections.map((s) => ({
              value: s.id,
              label: `${s.academic_class_name} - ${s.name}`,
            }))}
            placeholder="All Class Sections"
          />
          <FilterDropdown
            value={selectedSubject}
            onChange={setSelectedSubject}
            options={subjects.map((sub) => ({
              value: sub.id,
              label: `${sub.name} (${sub.subject_code})`,
            }))}
            placeholder="All Subjects"
          />
        </div>
      </Card>

      {/* Homework Cards Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading homework assignments..." />
        </div>
      ) : homeworks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
          <BookMarked className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#1E293B]">No Homework Assignments</h3>
          <p className="text-xs text-[#64748B] mt-1 mb-4">
            {isPrincipal
              ? 'No assignments have been published by teachers yet.'
              : 'Create your first assignment for your assigned class section.'}
          </p>
          {!isPrincipal && (
            <Button variant="primary" size="sm" icon={Plus} onClick={handleOpenCreate}>
              Create Homework
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {homeworks.map((hw) => (
            <HomeworkCard
              key={hw.id}
              homework={hw}
              role={isPrincipal ? 'PRINCIPAL' : 'TEACHER'}
              onViewDetails={(item) => {
                setActiveHomework(item);
                setIsDetailOpen(true);
              }}
              onReviewSubmissions={(item) =>
                navigate(
                  `${
                    isPrincipal ? '/principal/homework/submissions' : '/teacher/homework/submissions'
                  }?homework_id=${item.id}`
                )
              }
            />
          ))}
        </div>
      )}

      {/* Create / Edit Homework Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#17365D]">
                {activeHomework ? 'Edit Homework Assignment' : 'Create Homework Assignment'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {Object.keys(formErrors).length > 0 && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] space-y-1">
                  {Object.entries(formErrors).map(([field, err]) => (
                    <div key={field}>
                      • <span className="font-semibold capitalize">{field}</span>:{' '}
                      {Array.isArray(err) ? err.join(', ') : String(err)}
                    </div>
                  ))}
                </div>
              )}

              <Input
                label="Assignment Title"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g. Chapter 4 Quadratic Equations Practice"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                    Class Section <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    value={formData.section}
                    onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                  >
                    <option value="">Select Section</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.academic_class_name} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                    Subject <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                  >
                    <option value="">Select Subject</option>
                    {subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name} ({sub.subject_code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Description <span className="text-[#DC2626]">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detailed assignment prompt and questions..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Submission Guidelines / Instructions
                </label>
                <textarea
                  rows={2}
                  value={formData.instructions}
                  onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                  placeholder="e.g. Scan handwritten pages into a single PDF file."
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Assigned Date"
                  type="date"
                  required
                  value={formData.assigned_date}
                  onChange={(e) => setFormData({ ...formData, assigned_date: e.target.value })}
                />
                <Input
                  label="Due Date"
                  type="date"
                  required
                  value={formData.due_date}
                  onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                />
                <Input
                  label="Maximum Marks"
                  type="number"
                  min={1}
                  required
                  value={formData.max_marks}
                  onChange={(e) => setFormData({ ...formData, max_marks: e.target.value })}
                />
              </div>

              {/* Reference File */}
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Reference Material / Worksheet (Optional)
                </label>
                <input
                  type="file"
                  onChange={(e) => setFormData({ ...formData, attachment: e.target.files[0] })}
                  className="w-full text-xs text-[#64748B] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#17365D]/10 file:text-[#17365D] hover:file:bg-[#17365D]/20"
                />
              </div>

              {/* Submission Rules Checkboxes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                <label className="flex items-center gap-2 font-medium text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.allow_file_submission}
                    onChange={(e) => setFormData({ ...formData, allow_file_submission: e.target.checked })}
                    className="rounded text-[#17365D]"
                  />
                  Allow File Upload
                </label>
                <label className="flex items-center gap-2 font-medium text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.allow_text_submission}
                    onChange={(e) => setFormData({ ...formData, allow_text_submission: e.target.checked })}
                    className="rounded text-[#17365D]"
                  />
                  Allow Text Entry
                </label>
                <label className="flex items-center gap-2 font-medium text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.allow_resubmission}
                    onChange={(e) => setFormData({ ...formData, allow_resubmission: e.target.checked })}
                    className="rounded text-[#17365D]"
                  />
                  Allow Resubmission
                </label>
                <label className="flex items-center gap-2 font-medium text-[#1E293B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_published}
                    onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                    className="rounded text-[#17365D]"
                  />
                  Publish Now
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button variant="primary" size="md" type="submit" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : activeHomework ? 'Save Changes' : 'Publish Homework'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Drawer */}
      <DetailDrawer
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={activeHomework?.title || 'Assignment Details'}
        subtitle={`${activeHomework?.subject_name || ''} • ${activeHomework?.class_section_name || ''}`}
      >
        {activeHomework && (
          <div className="space-y-5 text-xs">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Assigned Date:</span>
                <span className="font-bold text-[#1E293B]">{formatIndianDate(activeHomework.assigned_date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Due Date:</span>
                <span className="font-bold text-[#DC2626]">{formatIndianDate(activeHomework.due_date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Maximum Marks:</span>
                <span className="font-bold text-[#17365D]">{activeHomework.max_marks}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Faculty:</span>
                <span className="font-semibold text-[#1E293B]">{activeHomework.teacher_name}</span>
              </div>
            </div>

            <div>
              <h4 className="font-bold uppercase tracking-wider text-[#64748B] mb-1">Description</h4>
              <p className="text-sm text-[#1E293B] whitespace-pre-wrap leading-relaxed">
                {activeHomework.description}
              </p>
            </div>

            {activeHomework.instructions && (
              <div>
                <h4 className="font-bold uppercase tracking-wider text-[#64748B] mb-1">Instructions</h4>
                <p className="text-xs text-[#64748B] bg-amber-50 p-3 rounded-xl border border-amber-100">
                  {activeHomework.instructions}
                </p>
              </div>
            )}

            {activeHomework.attachment && (
              <div>
                <h4 className="font-bold uppercase tracking-wider text-[#64748B] mb-1">Reference Attachment</h4>
                <a
                  href={activeHomework.attachment}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#17365D]/10 text-[#17365D] font-bold hover:bg-[#17365D]/20"
                >
                  <Paperclip className="w-4 h-4" /> Download Attachment
                </a>
              </div>
            )}

            <div className="pt-4 border-t border-[#E2E8F0] flex gap-2">
              {!isPrincipal && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Edit2}
                    onClick={() => {
                      setIsDetailOpen(false);
                      handleOpenEdit(activeHomework);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    onClick={() => {
                      setIsDetailOpen(false);
                      setIsDeleteOpen(true);
                    }}
                  >
                    Delete
                  </Button>
                </>
              )}
              <Button
                variant="primary"
                size="sm"
                fullWidth
                onClick={() => {
                  setIsDetailOpen(false);
                  navigate(
                    `${
                      isPrincipal ? '/principal/homework/submissions' : '/teacher/homework/submissions'
                    }?homework_id=${activeHomework.id}`
                  );
                }}
              >
                Review Submissions
              </Button>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Delete Confirmation */}
      <ConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title="Delete Homework Assignment"
        message={`Are you sure you want to delete "${activeHomework?.title}"? All student submissions associated with this assignment will also be removed.`}
        confirmText="Yes, Delete"
        loading={actionLoading}
      />
    </DashboardLayout>
  );
}
