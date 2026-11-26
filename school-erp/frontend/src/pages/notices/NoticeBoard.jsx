import React, { useState, useEffect } from 'react';
import {
  BellRing,
  Plus,
  Users,
  Pin,
  Paperclip,
  Download,
  AlertCircle,
  Eye,
  Send,
  Calendar,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import NoticeCard from '../../components/notices/NoticeCard';
import NoticeCategoryBadge, { NOTICE_CATEGORY_MAP } from '../../components/notices/NoticeCategoryBadge';
import NoticePriorityBadge from '../../components/notices/NoticePriorityBadge';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { noticeService } from '../../services/noticeService';
import { academicService } from '../../services/academicService';
import { dashboardService } from '../../services/dashboardService';
import { useAuth } from '../../context/AuthContext';

export default function NoticeBoard() {
  const { user } = useAuth();
  const role = user?.role || 'STUDENT';
  const isPrincipal = role === 'PRINCIPAL';
  const isTeacher = role === 'TEACHER';
  const isParent = role === 'PARENT';
  const canCreate = isPrincipal || isTeacher;

  const [notices, setNotices] = useState([]);
  const [sections, setSections] = useState([]);
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [activeNotice, setActiveNotice] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'GENERAL',
    priority: 'NORMAL',
    audience_type: isPrincipal ? 'ALL_SCHOOL' : 'SPECIFIC_CLASS',
    target_section: '',
    is_pinned: false,
    is_published: true,
    scheduled_for: '',
    expiry_date: '',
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
    if (canCreate) {
      academicService
        .getSections({ page_size: 100 })
        .then((res) => setSections(res.results || res))
        .catch(() => {});
    }
    if (isParent) {
      dashboardService
        .getParentChildren()
        .then((res) => {
          const list = res.children || res;
          setChildren(list);
          if (list.length > 0) setSelectedChildId(list[0].id || list[0].student_id);
        })
        .catch(() => {});
    }
  }, [canCreate, isParent]);

  const fetchNotices = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchQuery || undefined,
        category: categoryFilter || undefined,
        priority: priorityFilter || undefined,
        student_id: isParent && selectedChildId ? selectedChildId : undefined,
      };
      const res = await noticeService.getAll(params);
      setNotices(res.results || res);
    } catch (err) {
      showToast('Failed to load notices.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isParent && children.length > 0 && !selectedChildId) return;
    fetchNotices();
  }, [searchQuery, categoryFilter, priorityFilter, selectedChildId]);

  const handleOpenCreate = () => {
    setActiveNotice(null);
    setFormErrors({});
    setIsPreviewMode(false);
    setFormData({
      title: '',
      description: '',
      category: 'GENERAL',
      priority: 'NORMAL',
      audience_type: isPrincipal ? 'ALL_SCHOOL' : 'SPECIFIC_CLASS',
      target_section: sections[0]?.id || '',
      is_pinned: false,
      is_published: true,
      scheduled_for: '',
      expiry_date: '',
      attachment: null,
    });
    setIsFormOpen(true);
  };

  const handleOpenEdit = (notice) => {
    setActiveNotice(notice);
    setFormErrors({});
    setIsPreviewMode(false);
    setFormData({
      title: notice.title,
      description: notice.description,
      category: notice.category,
      priority: notice.priority,
      audience_type: notice.audience_type,
      target_section: notice.target_section || '',
      is_pinned: notice.is_pinned,
      is_published: notice.is_published,
      scheduled_for: notice.scheduled_for ? notice.scheduled_for.slice(0, 16) : '',
      expiry_date: notice.expiry_date ? notice.expiry_date.slice(0, 16) : '',
      attachment: null,
    });
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e, saveAsDraft = false) => {
    if (e) e.preventDefault();
    setFormErrors({});
    setActionLoading(true);

    try {
      const payload = new FormData();
      payload.append('title', formData.title.trim());
      payload.append('description', formData.description.trim());
      payload.append('category', formData.category);
      payload.append('priority', formData.priority);
      payload.append('audience_type', formData.audience_type);
      if (formData.audience_type === 'SPECIFIC_CLASS' && formData.target_section) {
        payload.append('target_section', formData.target_section);
      }
      if (isPrincipal) {
        payload.append('is_pinned', formData.is_pinned);
      }
      payload.append('is_published', saveAsDraft ? false : formData.is_published);
      if (formData.scheduled_for) {
        payload.append('scheduled_for', new Date(formData.scheduled_for).toISOString());
      }
      if (formData.expiry_date) {
        payload.append('expiry_date', new Date(formData.expiry_date).toISOString());
      }
      if (formData.attachment) {
        payload.append('attachment', formData.attachment);
      }

      if (!activeNotice) {
        await noticeService.create(payload);
        showToast(
          saveAsDraft
            ? 'Notice saved as draft.'
            : formData.scheduled_for
            ? 'Notice scheduled for future publication.'
            : 'Notice published and recipients notified.'
        );
      } else {
        await noticeService.update(activeNotice.id, payload);
        showToast('Notice updated successfully.');
      }

      setIsFormOpen(false);
      fetchNotices();
    } catch (err) {
      if (err.response?.data) setFormErrors(err.response.data);
      else showToast('Failed to save notice.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleTogglePin = async (notice) => {
    try {
      await noticeService.togglePin(notice.id);
      showToast(`Notice ${notice.is_pinned ? 'unpinned' : 'pinned'}.`);
      fetchNotices();
    } catch (err) {
      showToast('Could not update pin state.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeNotice) return;
    setActionLoading(true);
    try {
      await noticeService.delete(activeNotice.id);
      showToast('Notice deleted.');
      setIsDeleteOpen(false);
      fetchNotices();
    } catch (err) {
      showToast('Failed to delete notice.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadAttachment = async (notice) => {
    try {
      const response = await noticeService.downloadAttachment(notice.id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      const filename = notice.attachment.split('/').pop() || 'notice_attachment';
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (err) {
      showToast('Unable to download attachment.', 'error');
    }
  };

  return (
    <DashboardLayout>
      <PageHeader
        title="School Notice Board"
        subtitle="Official circulars, academic announcements, exam schedules, and emergency alerts."
        breadcrumbs={[
          { label: role.charAt(0) + role.slice(1).toLowerCase(), path: `/${role.toLowerCase()}/dashboard` },
          { label: 'Notice Board' },
        ]}
        badge={isPrincipal ? 'Full Notice Control' : isTeacher ? 'Class Circulars' : 'Official Circulars'}
        action={
          canCreate && (
            <Button variant="primary" size="md" icon={Plus} onClick={handleOpenCreate}>
              {isPrincipal ? 'Publish Notice' : 'Post Class Notice'}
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

      {/* Multi-Child Selector for Parents */}
      {isParent && children.length > 1 && (
        <Card className="p-4 mb-6 border border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#17365D]" />
            <span className="text-xs font-bold text-[#1E293B]">Filter Class Notices for Child:</span>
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

      {/* Filter Bar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search circulars by title or content..."
          />
          <FilterDropdown
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={Object.entries(NOTICE_CATEGORY_MAP).map(([k, v]) => ({ value: k, label: v.label }))}
            placeholder="All Categories"
          />
          <FilterDropdown
            value={priorityFilter}
            onChange={setPriorityFilter}
            options={[
              { value: 'LOW', label: 'Low Priority' },
              { value: 'NORMAL', label: 'Normal Priority' },
              { value: 'HIGH', label: 'High Priority' },
              { value: 'URGENT', label: 'Urgent / Emergency' },
            ]}
            placeholder="All Priorities"
          />
        </div>
      </Card>

      {/* Notice Cards Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading official notices..." />
        </div>
      ) : notices.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
          <BellRing className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#1E293B]">No Notices Available</h3>
          <p className="text-xs text-[#64748B] mt-1">No circulars match your current filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {notices.map((notice) => {
            const canManageThis = isPrincipal || (isTeacher && notice.posted_by === user?.id);
            return (
              <NoticeCard
                key={notice.id}
                notice={notice}
                canManage={canManageThis}
                canPin={isPrincipal}
                onView={(n) => {
                  setActiveNotice(n);
                  setIsDetailOpen(true);
                }}
                onEdit={handleOpenEdit}
                onDelete={(n) => {
                  setActiveNotice(n);
                  setIsDeleteOpen(true);
                }}
                onTogglePin={handleTogglePin}
              />
            );
          })}
        </div>
      )}

      {/* Create / Edit / Preview Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#17365D]">
                {isPreviewMode ? 'Notice Preview' : activeNotice ? 'Edit Notice' : 'Create Official Notice'}
              </h3>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Eye}
                  onClick={() => setIsPreviewMode(!isPreviewMode)}
                >
                  {isPreviewMode ? 'Back to Edit' : 'Preview'}
                </Button>
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="text-[#94A3B8] hover:text-[#1E293B] p-1"
                >
                  ✕
                </button>
              </div>
            </div>

            {isPreviewMode ? (
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <NoticeCategoryBadge category={formData.category} />
                  <NoticePriorityBadge priority={formData.priority} />
                </div>
                <h2 className="text-xl font-bold text-[#1E293B]">{formData.title || 'Untitled Notice'}</h2>
                <p className="text-sm text-[#1E293B] whitespace-pre-wrap leading-relaxed bg-[#F8FAFC] p-4 rounded-xl border border-[#E2E8F0]">
                  {formData.description || 'No description entered.'}
                </p>
                <div className="flex justify-end gap-2 pt-4 border-t border-[#E2E8F0]">
                  <Button variant="secondary" size="md" onClick={() => setIsPreviewMode(false)}>
                    Continue Editing
                  </Button>
                  <Button variant="primary" size="md" icon={Send} onClick={() => handleFormSubmit(null, false)} disabled={actionLoading}>
                    {actionLoading ? 'Publishing...' : 'Confirm & Publish'}
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => handleFormSubmit(e, false)} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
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
                  label="Notice Title"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Winter Vacation Schedule 2026"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                      Category
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                    >
                      {Object.entries(NOTICE_CATEGORY_MAP).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                      Priority
                    </label>
                    <select
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                    >
                      <option value="LOW">Low</option>
                      <option value="NORMAL">Normal</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                      Target Audience
                    </label>
                    <select
                      value={formData.audience_type}
                      onChange={(e) => setFormData({ ...formData, audience_type: e.target.value })}
                      disabled={isTeacher}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none disabled:bg-[#F8FAFC]"
                    >
                      {isPrincipal && <option value="ALL_SCHOOL">All School</option>}
                      {isPrincipal && <option value="TEACHERS">Teachers Only</option>}
                      {isPrincipal && <option value="STUDENTS">Students Only</option>}
                      {isPrincipal && <option value="PARENTS">Parents Only</option>}
                      <option value="SPECIFIC_CLASS">Specific Class Section</option>
                    </select>
                  </div>

                  {formData.audience_type === 'SPECIFIC_CLASS' && (
                    <div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                        Class Section <span className="text-[#DC2626]">*</span>
                      </label>
                      <select
                        value={formData.target_section}
                        onChange={(e) => setFormData({ ...formData, target_section: e.target.value })}
                        required
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                      >
                        <option value="">Select Class Section</option>
                        {sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.academic_class_name} - {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                    Announcement Content <span className="text-[#DC2626]">*</span>
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Write the complete official circular message..."
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Schedule Publication (Optional)"
                    type="datetime-local"
                    value={formData.scheduled_for}
                    onChange={(e) => setFormData({ ...formData, scheduled_for: e.target.value })}
                  />
                  <Input
                    label="Expiry Date (Optional)"
                    type="datetime-local"
                    value={formData.expiry_date}
                    onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                    Attachment (PDF, JPG, PNG — Max 10MB)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setFormData({ ...formData, attachment: e.target.files[0] })}
                    className="w-full text-xs text-[#64748B] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#17365D]/10 file:text-[#17365D]"
                  />
                </div>

                {isPrincipal && (
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#1E293B] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={formData.is_pinned}
                      onChange={(e) => setFormData({ ...formData, is_pinned: e.target.checked })}
                      className="rounded text-[#17365D]"
                    />
                    Pin this notice to top of Notice Board
                  </label>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-4 border-t border-[#E2E8F0]">
                  <Button variant="secondary" size="md" type="button" onClick={() => setIsFormOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    type="button"
                    onClick={() => handleFormSubmit(null, true)}
                    disabled={actionLoading}
                  >
                    Save as Draft
                  </Button>
                  <Button variant="primary" size="md" type="submit" icon={Send} disabled={actionLoading}>
                    {actionLoading ? 'Saving...' : formData.scheduled_for ? 'Schedule Notice' : 'Publish Now'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Read Notice Modal */}
      {isDetailOpen && activeNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <NoticeCategoryBadge category={activeNotice.category} />
                <NoticePriorityBadge priority={activeNotice.priority} />
              </div>
              <button
                type="button"
                onClick={() => setIsDetailOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <h2 className="text-xl font-bold text-[#17365D]">{activeNotice.title}</h2>
              <div className="text-xs text-[#64748B] flex flex-wrap gap-4 pb-3 border-b border-[#F1F5F9]">
                <span>Posted by: <strong className="text-[#1E293B]">{activeNotice.posted_by_name}</strong></span>
                <span>Published: <strong className="text-[#1E293B]">{formatIndianDate(activeNotice.published_at)}</strong></span>
                {activeNotice.expiry_date && (
                  <span>Expires: <strong className="text-[#DC2626]">{formatIndianDate(activeNotice.expiry_date)}</strong></span>
                )}
              </div>

              <div className="text-sm text-[#1E293B] whitespace-pre-wrap leading-relaxed">
                {activeNotice.description}
              </div>

              {activeNotice.attachment && (
                <div className="pt-3 border-t border-[#F1F5F9]">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Download}
                    onClick={() => handleDownloadAttachment(activeNotice)}
                  >
                    Download Official Attachment
                  </Button>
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

      <ConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title="Delete Official Notice"
        message={`Are you sure you want to permanently delete "${activeNotice?.title}"?`}
        confirmText="Yes, Delete"
        loading={actionLoading}
      />
    </DashboardLayout>
  );
}
