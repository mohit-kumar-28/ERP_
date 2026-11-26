import React, { useState, useEffect } from 'react';
import {
  Users,
  Building2,
  BookOpen,
  Plus,
  Trash2,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import DataTable from '../../components/common/DataTable';
import FilterDropdown from '../../components/common/FilterDropdown';
import SearchBar from '../../components/common/SearchBar';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import { academicService, teacherService } from '../../services/academicService';

export default function AssignmentManagement() {
  const [assignments, setAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [activeAssignment, setActiveAssignment] = useState(null);

  const [formData, setFormData] = useState({
    teacher: '',
    section: '',
    subject: '',
    academic_year: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadAllData = async () => {
    try {
      setLoading(true);
      const [asgRes, teaRes, secRes, subRes, yrRes] = await Promise.all([
        academicService.getAssignments(),
        teacherService.getAll({ page_size: 100 }),
        academicService.getSections({ page_size: 100 }),
        academicService.getSubjects({ page_size: 100 }),
        academicService.getYears(),
      ]);
      setAssignments(asgRes.results || asgRes);
      setTeachers(teaRes.results || teaRes);
      setSections(secRes.results || secRes);
      setSubjects(subRes.results || subRes);
      setAcademicYears(yrRes.results || yrRes);
    } catch (err) {
      showToast('Failed to load faculty assignments data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleOpenAddModal = () => {
    setFormErrors({});
    const activeYr = academicYears.find((y) => y.is_active);
    setFormData({
      teacher: '',
      section: '',
      subject: '',
      academic_year: activeYr ? activeYr.id : '',
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setActionLoading(true);

    try {
      const payload = {
        teacher: Number(formData.teacher),
        section: Number(formData.section),
        subject: Number(formData.subject),
        academic_year: Number(formData.academic_year),
      };

      await academicService.createAssignment(payload);
      showToast('Faculty assignment confirmed successfully.');
      setIsModalOpen(false);
      loadAllData();
    } catch (err) {
      if (err.response?.data) {
        setFormErrors(err.response.data);
      } else {
        showToast('Duplicate assignment detected or invalid data.', 'error');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeAssignment) return;
    setActionLoading(true);
    try {
      await academicService.deleteAssignment(activeAssignment.id);
      showToast('Teacher assignment revoked successfully.');
      setIsDeleteModalOpen(false);
      loadAllData();
    } catch (err) {
      showToast('Could not revoke assignment.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Filtered assignments
  const filteredAssignments = assignments.filter((a) => {
    if (selectedTeacher && a.teacher !== Number(selectedTeacher)) return false;
    if (selectedSection && a.section !== Number(selectedSection)) return false;
    if (selectedSubject && a.subject !== Number(selectedSubject)) return false;
    return true;
  });

  const columns = [
    {
      key: 'teacher_name',
      label: 'Faculty Member',
      render: (val, row) => (
        <div>
          <div className="font-semibold text-sm text-[#1E293B]">{val}</div>
          <div className="font-mono text-xs text-[#64748B]">{row.employee_id}</div>
        </div>
      ),
    },
    {
      key: 'class_section_name',
      label: 'Class & Section',
      render: (val) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17365D] bg-[#F1F5F9] px-2.5 py-1 rounded-lg">
          <Building2 className="w-3.5 h-3.5 text-[#3B82F6]" />
          {val}
        </span>
      ),
    },
    {
      key: 'subject_name',
      label: 'Subject Assigned',
      render: (val, row) => (
        <div>
          <div className="font-medium text-sm text-[#1E293B]">{val}</div>
          <span className="font-mono text-xs text-[#64748B]">{row.subject_code}</span>
        </div>
      ),
    },
    {
      key: 'academic_year_name',
      label: 'Academic Cycle',
      render: (val) => (
        <span className="text-xs text-[#64748B] flex items-center gap-1">
          <Calendar className="w-3 h-3 text-[#3B82F6]" /> {val || '2026-2027'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      cellClassName: 'text-right',
      render: (_, row) => (
        <button
          type="button"
          onClick={() => {
            setActiveAssignment(row);
            setIsDeleteModalOpen(true);
          }}
          className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-lg transition-colors"
          title="Revoke Assignment"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="Teacher-Subject Assignments"
        subtitle="Deploy faculty across specific class sections and academic subjects."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Assignments' }]}
        badge="Academic Deployment"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Plus}
            onClick={handleOpenAddModal}
          >
            Assign Faculty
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Total Assignments"
          value={assignments.length}
          subtitle="Course pairings"
          icon={Users}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Classes Covered"
          value={Array.from(new Set(assignments.map((a) => a.class_section_name))).length}
          subtitle="Cohorts staffed"
          icon={Building2}
          iconColor="text-[#245A81]"
          iconBg="bg-[#245A81]/10"
        />
        <StatCard
          title="Subjects Deployed"
          value={Array.from(new Set(assignments.map((a) => a.subject))).length}
          subtitle="Curriculum disciplines"
          icon={BookOpen}
          iconColor="text-[#3B82F6]"
          iconBg="bg-[#3B82F6]/10"
        />
        <StatCard
          title="Teaching Staff"
          value={Array.from(new Set(assignments.map((a) => a.teacher))).length}
          subtitle="Assigned faculty"
          icon={CheckCircle2}
          iconColor="text-[#16A34A]"
          iconBg="bg-[#16A34A]/10"
        />
      </div>

      {/* Filters Bar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <FilterDropdown
              label="Filter by Faculty"
              value={selectedTeacher}
              onChange={setSelectedTeacher}
              options={teachers.map((t) => ({ value: t.id, label: `${t.full_name} (${t.employee_id})` }))}
              placeholder="All Faculty"
            />
          </div>
          <div>
            <FilterDropdown
              label="Filter by Class Section"
              value={selectedSection}
              onChange={setSelectedSection}
              options={sections.map((s) => ({
                value: s.id,
                label: `${s.academic_class_name} - ${s.name}`,
              }))}
              placeholder="All Class Sections"
            />
          </div>
          <div>
            <FilterDropdown
              label="Filter by Subject"
              value={selectedSubject}
              onChange={setSelectedSubject}
              options={subjects.map((sub) => ({
                value: sub.id,
                label: `${sub.name} (${sub.subject_code})`,
              }))}
              placeholder="All Subjects"
            />
          </div>
        </div>
      </Card>

      {/* Main Table */}
      <DataTable
        columns={columns}
        data={filteredAssignments}
        loading={loading}
        emptyTitle="No Teacher Assignments"
        emptyMessage="No faculty-to-course assignments found matching your filter criteria."
        emptyAction={
          <Button variant="primary" size="sm" icon={Plus} onClick={handleOpenAddModal}>
            Create Assignment
          </Button>
        }
      />

      {/* Assign Faculty Modal Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#17365D]">Assign Faculty to Subject</h3>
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

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Select Faculty Member <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={formData.teacher}
                  onChange={(e) => setFormData({ ...formData, teacher: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Choose Teacher</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.employee_id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Target Class & Section <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={formData.section}
                  onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Choose Class Section</option>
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
                  <option value="">Choose Subject</option>
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.subject_code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Academic Cycle <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={formData.academic_year}
                  onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Choose Academic Cycle</option>
                  {academicYears.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name} {y.is_active ? '(Active Cycle)' : ''}
                    </option>
                  ))}
                </select>
              </div>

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
                  {actionLoading ? 'Assigning...' : 'Confirm Assignment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Revoking Assignment */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title="Revoke Faculty Assignment"
        message={`Are you sure you want to revoke the assignment of ${activeAssignment?.teacher_name} for ${activeAssignment?.subject_name} in ${activeAssignment?.class_section_name}?`}
        confirmText="Yes, Revoke Assignment"
        loading={actionLoading}
      />
    </DashboardLayout>
  );
}
