import React, { useState, useEffect } from 'react';
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  Users,
  Layers,
  GraduationCap,
  Calendar,
  AlertCircle,
  UserCheck,
  CheckCircle2,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import LoadingState from '../../components/dashboard/LoadingState';
import { academicService, teacherService } from '../../services/academicService';

export default function ClassManagement() {
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'class' | 'section', item: obj }

  const [activeClass, setActiveClass] = useState(null);
  const [classForm, setClassForm] = useState({
    name: '',
    academic_year: '',
    class_teacher: '',
  });

  const [sectionForm, setSectionForm] = useState({
    academic_class: '',
    name: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [clsRes, teaRes, yrRes] = await Promise.all([
        academicService.getClasses(),
        teacherService.getAll({ page_size: 100 }),
        academicService.getYears(),
      ]);
      setClasses(clsRes.results || clsRes);
      setTeachers(teaRes.results || teaRes);
      setAcademicYears(yrRes.results || yrRes);
    } catch (err) {
      showToast('Failed to load academic class structure.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Class form handlers
  const handleOpenAddClass = () => {
    setActiveClass(null);
    setFormErrors({});
    const activeYr = academicYears.find((y) => y.is_active);
    setClassForm({
      name: '',
      academic_year: activeYr ? activeYr.id : '',
      class_teacher: '',
    });
    setIsClassModalOpen(true);
  };

  const handleOpenEditClass = (cls) => {
    setActiveClass(cls);
    setFormErrors({});
    setClassForm({
      name: cls.name,
      academic_year: cls.academic_year,
      class_teacher: cls.class_teacher || '',
    });
    setIsClassModalOpen(true);
  };

  const handleSaveClass = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setActionLoading(true);

    try {
      const payload = {
        name: classForm.name.trim(),
        academic_year: Number(classForm.academic_year),
        class_teacher: classForm.class_teacher ? Number(classForm.class_teacher) : null,
      };

      if (!activeClass) {
        await academicService.createClass(payload);
        showToast('Academic class created successfully.');
      } else {
        await academicService.updateClass(activeClass.id, payload);
        showToast('Class details updated successfully.');
      }

      setIsClassModalOpen(false);
      loadData();
    } catch (err) {
      if (err.response?.data) {
        setFormErrors(err.response.data);
      } else {
        showToast('Failed to save class. Ensure unique name per academic year.', 'error');
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Section form handlers
  const handleOpenAddSection = (cls = null) => {
    setFormErrors({});
    setSectionForm({
      academic_class: cls ? cls.id : classes[0]?.id || '',
      name: '',
    });
    setIsSectionModalOpen(true);
  };

  const handleSaveSection = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setActionLoading(true);

    try {
      const payload = {
        academic_class: Number(sectionForm.academic_class),
        name: sectionForm.name.trim(),
      };
      await academicService.createSection(payload);
      showToast('Section created successfully.');
      setIsSectionModalOpen(false);
      loadData();
    } catch (err) {
      if (err.response?.data) {
        setFormErrors(err.response.data);
      } else {
        showToast('Failed to save section.', 'error');
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Delete handlers
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      if (deleteTarget.type === 'class') {
        await academicService.deleteClass(deleteTarget.item.id);
        showToast(`Class "${deleteTarget.item.name}" deleted successfully.`);
      } else {
        await academicService.deleteSection(deleteTarget.item.id);
        showToast(`Section "${deleteTarget.item.name}" removed successfully.`);
      }
      setIsDeleteModalOpen(false);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast('Cannot delete record with active enrolled students.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const totalSections = classes.reduce((sum, c) => sum + (c.sections?.length || 0), 0);
  const totalStudents = classes.reduce((sum, c) => sum + (c.total_students || 0), 0);

  return (
    <DashboardLayout>
      <PageHeader
        title="Class & Section Management"
        subtitle="Configure academic grade structure, sections, student capacity, and class teacher assignments."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Classes & Sections' }]}
        badge="Academic Structure"
        action={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={Plus}
              onClick={() => handleOpenAddSection()}
            >
              Add Section
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={Plus}
              onClick={handleOpenAddClass}
            >
              Add Class
            </Button>
          </div>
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
          title="Total Classes"
          value={classes.length}
          subtitle="Grades configured"
          icon={Building2}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Total Sections"
          value={totalSections}
          subtitle="Active cohorts"
          icon={Layers}
          iconColor="text-[#245A81]"
          iconBg="bg-[#245A81]/10"
        />
        <StatCard
          title="Assigned Supervisors"
          value={classes.filter((c) => c.class_teacher).length}
          subtitle="Class teachers assigned"
          icon={UserCheck}
          iconColor="text-[#16A34A]"
          iconBg="bg-[#16A34A]/10"
        />
        <StatCard
          title="Enrolled Students"
          value={totalStudents}
          subtitle="Across all sections"
          icon={GraduationCap}
          iconColor="text-[#3B82F6]"
          iconBg="bg-[#3B82F6]/10"
        />
      </div>

      {/* Class Tree / Grid Display */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading academic classes..." />
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
          <Building2 className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#1E293B]">No Classes Configured</h3>
          <p className="text-xs text-[#64748B] max-w-sm mx-auto mt-1 mb-4">
            Initialize academic classes for the current academic session.
          </p>
          <Button variant="primary" size="sm" icon={Plus} onClick={handleOpenAddClass}>
            Add First Class
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classes.map((cls) => (
            <Card
              key={cls.id}
              className="p-5 border border-[#E2E8F0] hover:border-[#CBD5E1] transition-all flex flex-col justify-between shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between pb-3 border-b border-[#F1F5F9]">
                  <div>
                    <h3 className="text-base font-bold text-[#17365D]">{cls.name}</h3>
                    <span className="text-xs text-[#64748B] flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3.5 h-3.5 text-[#3B82F6]" />
                      {cls.academic_year_name || '2026-2027'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEditClass(cls)}
                      className="p-1.5 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F1F5F9] rounded-lg transition-colors"
                      title="Edit Class"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget({ type: 'class', item: cls });
                        setIsDeleteModalOpen(true);
                      }}
                      className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete Class"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Class Teacher In-charge */}
                <div className="mt-3 p-2.5 bg-[#F8FAFC] rounded-xl flex items-center justify-between text-xs">
                  <span className="text-[#64748B]">Class Supervisor:</span>
                  <span className="font-semibold text-[#1E293B]">
                    {cls.class_teacher_name || (
                      <span className="text-[#94A3B8] italic font-normal">Not Assigned</span>
                    )}
                  </span>
                </div>

                {/* Sections List */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                    <span>Sections ({cls.sections?.length || 0})</span>
                    <button
                      type="button"
                      onClick={() => handleOpenAddSection(cls)}
                      className="text-[#3B82F6] hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Section
                    </button>
                  </div>

                  <div className="space-y-2">
                    {cls.sections && cls.sections.length > 0 ? (
                      cls.sections.map((sec) => (
                        <div
                          key={sec.id}
                          className="flex items-center justify-between p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs hover:border-[#CBD5E1] transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#17365D]">{sec.name}</span>
                            <span className="text-[11px] text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-full font-medium">
                              {sec.student_count || 0} Students
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget({ type: 'section', item: sec });
                              setIsDeleteModalOpen(true);
                            }}
                            className="text-[#94A3B8] hover:text-[#DC2626] p-1 rounded transition-colors"
                            title="Remove Section"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-4 bg-[#F8FAFC] rounded-xl text-xs text-[#94A3B8] italic">
                        No sections yet. Click "+ Add Section" above.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
                <span>Total Enrolled:</span>
                <span className="font-bold text-[#17365D] text-sm">
                  {cls.total_students || 0} Students
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Class Modal Dialog */}
      {isClassModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#17365D]">
                {activeClass ? 'Edit Academic Class' : 'Create Academic Class'}
              </h3>
              <button
                type="button"
                onClick={() => setIsClassModalOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="p-6 space-y-4">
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
                label="Class Name"
                required
                value={classForm.name}
                onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                placeholder="e.g. Grade 10"
              />

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Academic Year <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={classForm.academic_year}
                  onChange={(e) => setClassForm({ ...classForm, academic_year: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Select Academic Year</option>
                  {academicYears.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name} {y.is_active ? '(Active Cycle)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Class Supervisor (Faculty)
                </label>
                <select
                  value={classForm.class_teacher}
                  onChange={(e) => setClassForm({ ...classForm, class_teacher: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Select Primary Teacher (Optional)</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.employee_id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={() => setIsClassModalOpen(false)}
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
                  {actionLoading ? 'Saving...' : activeClass ? 'Update Class' : 'Create Class'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Section Modal Dialog */}
      {isSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#17365D]">Add New Section</h3>
              <button
                type="button"
                onClick={() => setIsSectionModalOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSection} className="p-6 space-y-4">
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
                  Academic Class <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  value={sectionForm.academic_class}
                  onChange={(e) => setSectionForm({ ...sectionForm, academic_class: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="">Select Parent Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.academic_year_name})
                    </option>
                  ))}
                </select>
              </div>

              <Input
                label="Section Name"
                required
                value={sectionForm.name}
                onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
                placeholder="e.g. Section A"
              />

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={() => setIsSectionModalOpen(false)}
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
                  {actionLoading ? 'Creating...' : 'Create Section'}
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
        title={`Delete Academic ${deleteTarget?.type === 'class' ? 'Class' : 'Section'}`}
        message={`Are you sure you want to delete ${deleteTarget?.type === 'class' ? 'class' : 'section'} "${
          deleteTarget?.item?.name
        }"? All linked records must be vacant.`}
        confirmText="Yes, Permanently Delete"
        loading={actionLoading}
      />
    </DashboardLayout>
  );
}
