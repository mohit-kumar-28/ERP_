import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  Search,
  AlertCircle,
  FileText,
  Users,
  GraduationCap,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import { academicService } from '../../services/academicService';

export default function SubjectManagement() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeSubject, setActiveSubject] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    subject_code: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchSubjects = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchQuery || undefined,
      };
      const response = await academicService.getSubjects(params);
      setSubjects(response.results || response);
    } catch (err) {
      showToast('Failed to retrieve subject curricula.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, [searchQuery]);

  const handleOpenAddModal = () => {
    setActiveSubject(null);
    setFormErrors({});
    setFormData({
      name: '',
      subject_code: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (subject) => {
    setActiveSubject(subject);
    setFormErrors({});
    setFormData({
      name: subject.name,
      subject_code: subject.subject_code,
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setActionLoading(true);

    try {
      const payload = {
        name: formData.name.trim(),
        subject_code: formData.subject_code.trim().toUpperCase(),
      };

      if (!activeSubject) {
        await academicService.createSubject(payload);
        showToast('Subject created successfully.');
      } else {
        await academicService.updateSubject(activeSubject.id, payload);
        showToast('Subject details updated successfully.');
      }

      setIsModalOpen(false);
      fetchSubjects();
    } catch (err) {
      if (err.response?.data) {
        setFormErrors(err.response.data);
      } else {
        showToast('Operation failed. Ensure subject code is unique.', 'error');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeSubject) return;
    setActionLoading(true);
    try {
      await academicService.deleteSubject(activeSubject.id);
      showToast(`Subject "${activeSubject.name}" deleted successfully.`);
      setIsDeleteModalOpen(false);
      fetchSubjects();
    } catch (err) {
      showToast('Cannot delete subject that is assigned to teachers.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    {
      key: 'subject_code',
      label: 'Subject Code',
      render: (val) => (
        <span className="font-mono text-xs font-bold text-[#17365D] bg-[#17365D]/10 px-2.5 py-1 rounded-md">
          {val}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Subject Name',
      render: (val) => (
        <span className="font-semibold text-sm text-[#1E293B]">{val}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      cellClassName: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenEditModal(row)}
            className="p-1.5 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F1F5F9] rounded-lg transition-colors"
            title="Edit Subject"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSubject(row);
              setIsDeleteModalOpen(true);
            }}
            className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-lg transition-colors"
            title="Delete Subject"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="Subject Management"
        subtitle="Manage academic disciplines, course codes, and curriculum offerings."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Subjects' }]}
        badge="Academic Curricula"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Plus}
            onClick={handleOpenAddModal}
          >
            Add Subject
          </Button>
        }
      />

      {/* Toast Alert */}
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

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <StatCard
          title="Total Subjects"
          value={subjects.length}
          subtitle="Curriculum disciplines"
          icon={BookOpen}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Academic Scope"
          value="All Grades"
          subtitle="Pre-Primary to Higher Secondary"
          icon={GraduationCap}
          iconColor="text-[#245A81]"
          iconBg="bg-[#245A81]/10"
        />
        <StatCard
          title="Curriculum Format"
          value="Standardized"
          subtitle="CBSE / ICSE / State Aligned"
          icon={FileText}
          iconColor="text-[#3B82F6]"
          iconBg="bg-[#3B82F6]/10"
        />
      </div>

      {/* Search Bar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <SearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search subject by code or name (e.g. MATH101, Science)..."
        />
      </Card>

      {/* Subjects Table */}
      <DataTable
        columns={columns}
        data={subjects}
        loading={loading}
        emptyTitle="No Subjects Found"
        emptyMessage="Try searching with a different keyword or create a new subject."
        emptyAction={
          <Button variant="primary" size="sm" icon={Plus} onClick={handleOpenAddModal}>
            Add First Subject
          </Button>
        }
      />

      {/* Add / Edit Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#17365D]">
                {activeSubject ? 'Edit Subject' : 'Add New Subject'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              {Object.keys(formErrors).length > 0 && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                  {Object.entries(formErrors).map(([field, err]) => (
                    <div key={field}>
                      • <span className="font-semibold capitalize">{field}</span>:{' '}
                      {Array.isArray(err) ? err.join(', ') : String(err)}
                    </div>
                  ))}
                </div>
              )}

              <Input
                label="Subject Name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Mathematics"
              />

              <Input
                label="Subject Code"
                required
                value={formData.subject_code}
                onChange={(e) => setFormData({ ...formData, subject_code: e.target.value.toUpperCase() })}
                placeholder="e.g. MATH101"
              />

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Saving...' : activeSubject ? 'Update Subject' : 'Create Subject'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Deletion */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title="Delete Subject Discipline"
        message={`Are you sure you want to delete "${activeSubject?.name}" (${activeSubject?.subject_code})? Ensure no teacher assignments rely on this subject.`}
        confirmText="Yes, Permanently Delete"
        loading={actionLoading}
      />
    </DashboardLayout>
  );
}
