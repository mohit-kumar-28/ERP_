import React, { useState, useEffect, useMemo } from 'react';
import {
  GraduationCap,
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Building2,
  Users,
  UserCheck,
  Calendar,
  Phone,
  Mail,
  MapPin,
  AlertCircle,
  Shield,
  Layers,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import Pagination from '../../components/common/Pagination';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import DetailDrawer from '../../components/common/DetailDrawer';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import { studentService, academicService } from '../../services/academicService';

export default function StudentManagement() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 15;

  // Modals & Drawers
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);

  const [activeStudent, setActiveStudent] = useState(null);
  const [formData, setFormData] = useState({
    admission_number: '',
    roll_number: '',
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    date_of_birth: '',
    gender: 'MALE',
    address: '',
    admission_date: new Date().toISOString().split('T')[0],
    class_section: '',
    academic_year: '',
    parent_name: '',
    parent_phone: '',
    parent_relationship: 'FATHER',
    password: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Fetch initial master data
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [clsRes, secRes, yrRes] = await Promise.all([
          academicService.getClasses(),
          academicService.getSections(),
          academicService.getYears(),
        ]);
        setClasses(clsRes.results || clsRes);
        setSections(secRes.results || secRes);
        setAcademicYears(yrRes.results || yrRes);
      } catch (err) {
        console.error('Failed to load academic metadata', err);
      }
    };
    fetchMetadata();
  }, []);

  // Fetch students
  const fetchStudents = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchQuery || undefined,
        class_id: selectedClass || undefined,
        section: selectedSection || undefined,
        status: selectedStatus || undefined,
        academic_year: selectedYear || undefined,
        page: currentPage,
      };
      const response = await studentService.getAll(params);
      if (response.results) {
        setStudents(response.results);
        setTotalCount(response.count);
      } else {
        setStudents(response);
        setTotalCount(response.length);
      }
    } catch (err) {
      showToast('Failed to retrieve student directory.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [searchQuery, selectedClass, selectedSection, selectedStatus, selectedYear, currentPage]);

  // Filter sections by selected class in form
  const availableFormSections = useMemo(() => {
    if (!formData.class_id) return sections;
    return sections.filter((s) => s.academic_class === Number(formData.class_id));
  }, [sections, formData.class_id]);

  // Filter sections in the filter bar
  const availableFilterSections = useMemo(() => {
    if (!selectedClass) return sections;
    return sections.filter((s) => s.academic_class === Number(selectedClass));
  }, [sections, selectedClass]);

  // Form open handlers
  const handleOpenCreateModal = () => {
    setActiveStudent(null);
    setFormErrors({});
    const activeYearObj = academicYears.find((y) => y.is_active);
    setFormData({
      admission_number: '',
      roll_number: '',
      first_name: '',
      last_name: '',
      email: '',
      phone_number: '',
      date_of_birth: '',
      gender: 'MALE',
      address: '',
      admission_date: new Date().toISOString().split('T')[0],
      class_id: '',
      class_section: '',
      academic_year: activeYearObj ? activeYearObj.id : '',
      parent_name: '',
      parent_phone: '',
      parent_relationship: 'FATHER',
      password: 'SchoolERP@123',
    });
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (student) => {
    setActiveStudent(student);
    setFormErrors({});
    const secObj = sections.find((s) => s.id === student.class_section);
    setFormData({
      admission_number: student.admission_number,
      roll_number: student.roll_number || '',
      first_name: student.first_name,
      last_name: student.last_name,
      email: student.email || '',
      phone_number: student.phone_number || '',
      date_of_birth: student.date_of_birth,
      gender: student.gender,
      address: student.address || '',
      admission_date: student.admission_date,
      class_id: secObj ? secObj.academic_class : '',
      class_section: student.class_section || '',
      academic_year: student.academic_year || '',
      parent_name: '',
      parent_phone: '',
      parent_relationship: 'FATHER',
      password: '',
    });
    setIsFormModalOpen(true);
  };

  const handleOpenDetailDrawer = (student) => {
    setActiveStudent(student);
    setIsDetailDrawerOpen(true);
  };

  // Form submit handler
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setActionLoading(true);

    try {
      const payload = {
        admission_number: formData.admission_number,
        roll_number: formData.roll_number || null,
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email || undefined,
        phone_number: formData.phone_number || '',
        date_of_birth: formData.date_of_birth,
        gender: formData.gender,
        address: formData.address || '',
        admission_date: formData.admission_date,
        class_section: formData.class_section ? Number(formData.class_section) : null,
        academic_year: formData.academic_year ? Number(formData.academic_year) : null,
      };

      if (!activeStudent) {
        payload.password = formData.password || 'SchoolERP@123';
        if (formData.parent_name) {
          payload.parent_name = formData.parent_name;
          payload.parent_phone = formData.parent_phone;
          payload.parent_relationship = formData.parent_relationship;
        }
        await studentService.create(payload);
        showToast('Student enrolled and credentials created successfully.');
      } else {
        if (formData.password) {
          payload.password = formData.password;
        }
        await studentService.update(activeStudent.id, payload);
        showToast('Student profile updated successfully.');
      }

      setIsFormModalOpen(false);
      fetchStudents();
    } catch (err) {
      if (err.response?.data) {
        setFormErrors(err.response.data);
      } else {
        showToast('Operation failed. Please verify inputs.', 'error');
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle active/inactive status
  const handleConfirmToggleStatus = async () => {
    if (!activeStudent) return;
    setActionLoading(true);
    try {
      await studentService.toggleStatus(activeStudent.id);
      showToast(
        `Student account status ${
          activeStudent.is_active ? 'deactivated' : 'activated'
        } successfully.`
      );
      setIsStatusModalOpen(false);
      fetchStudents();
    } catch (err) {
      showToast('Could not modify student status.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Delete student
  const handleConfirmDelete = async () => {
    if (!activeStudent) return;
    setActionLoading(true);
    try {
      await studentService.delete(activeStudent.id);
      showToast('Student record purged successfully.');
      setIsDeleteModalOpen(false);
      fetchStudents();
    } catch (err) {
      showToast('Could not delete student record.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Table columns definition
  const columns = [
    {
      key: 'admission_number',
      label: 'Admission No',
      render: (val) => (
        <span className="font-mono text-xs font-bold text-[#17365D] bg-[#17365D]/10 px-2.5 py-1 rounded-md">
          {val}
        </span>
      ),
    },
    {
      key: 'full_name',
      label: 'Student Name',
      render: (val, row) => (
        <div>
          <div className="font-semibold text-[#1E293B]">{val}</div>
          <div className="text-xs text-[#64748B]">{row.email || `@${row.username}`}</div>
        </div>
      ),
    },
    {
      key: 'class_section_name',
      label: 'Class & Section',
      render: (val) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E293B] bg-[#F1F5F9] px-2.5 py-1 rounded-lg">
          <Building2 className="w-3.5 h-3.5 text-[#3B82F6]" />
          {val || 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'roll_number',
      label: 'Roll No',
      render: (val) => (
        <span className="text-xs font-medium text-[#64748B]">{val || '—'}</span>
      ),
    },
    {
      key: 'gender',
      label: 'Gender',
      render: (val) => (
        <span className="text-xs font-medium capitalize text-[#64748B]">{val?.toLowerCase()}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val, row) => {
        const isActive = row.is_active && val === 'ACTIVE';
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
              isActive
                ? 'bg-[#16A34A]/10 text-[#16A34A]'
                : 'bg-[#DC2626]/10 text-[#DC2626]'
            }`}
          >
            {isActive ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : (
              <XCircle className="w-3 h-3" />
            )}
            {val}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      cellClassName: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => handleOpenDetailDrawer(row)}
            className="p-1.5 text-[#64748B] hover:text-[#17365D] hover:bg-[#F1F5F9] rounded-lg transition-colors"
            title="View Full Profile"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleOpenEditModal(row)}
            className="p-1.5 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F1F5F9] rounded-lg transition-colors"
            title="Edit Student"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveStudent(row);
              setIsStatusModalOpen(true);
            }}
            className={`p-1.5 rounded-lg transition-colors ${
              row.is_active
                ? 'text-[#64748B] hover:text-[#DC2626] hover:bg-red-50'
                : 'text-[#64748B] hover:text-[#16A34A] hover:bg-green-50'
            }`}
            title={row.is_active ? 'Deactivate Student' : 'Activate Student'}
          >
            <UserCheck className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveStudent(row);
              setIsDeleteModalOpen(true);
            }}
            className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-lg transition-colors"
            title="Purge Record"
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
        title="Student Management"
        subtitle="Manage official student admissions, class placements, parent contacts, and credentials."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Students' }]}
        badge="Academic Administration"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Plus}
            onClick={handleOpenCreateModal}
          >
            New Student Admission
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

      {/* Top Statistical Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Total Admissions"
          value={totalCount}
          subtitle="Registered in database"
          icon={GraduationCap}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Active Students"
          value={students.filter((s) => s.is_active).length}
          subtitle="Currently attending"
          icon={UserCheck}
          iconColor="text-[#16A34A]"
          iconBg="bg-[#16A34A]/10"
        />
        <StatCard
          title="Class Sections"
          value={sections.length}
          subtitle="Across all grades"
          icon={Building2}
          iconColor="text-[#245A81]"
          iconBg="bg-[#245A81]/10"
        />
        <StatCard
          title="Academic Cycle"
          value={academicYears.find((y) => y.is_active)?.name || '2026-2027'}
          subtitle="Current operative year"
          icon={Calendar}
          iconColor="text-[#3B82F6]"
          iconBg="bg-[#3B82F6]/10"
        />
      </div>

      {/* Search and Filters Bar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search by name, admission no, roll no..."
            />
          </div>
          <div>
            <FilterDropdown
              value={selectedClass}
              onChange={(val) => {
                setSelectedClass(val);
                setSelectedSection('');
              }}
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
              placeholder="All Classes"
            />
          </div>
          <div>
            <FilterDropdown
              value={selectedSection}
              onChange={setSelectedSection}
              options={availableFilterSections.map((s) => ({
                value: s.id,
                label: `${s.academic_class_name || ''} - ${s.name}`,
              }))}
              placeholder="All Sections"
              disabled={availableFilterSections.length === 0}
            />
          </div>
          <div>
            <FilterDropdown
              value={selectedStatus}
              onChange={setSelectedStatus}
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
                { value: 'GRADUATED', label: 'Graduated' },
                { value: 'TRANSFERRED', label: 'Transferred' },
              ]}
              placeholder="All Statuses"
            />
          </div>
        </div>
      </Card>

      {/* Main Students Table */}
      <DataTable
        columns={columns}
        data={students}
        loading={loading}
        emptyTitle="No Students Found"
        emptyMessage="Try adjusting your filters or search keywords, or enroll a new student."
        emptyAction={
          <Button variant="primary" size="sm" icon={Plus} onClick={handleOpenCreateModal}>
            Enroll Student
          </Button>
        }
      />

      {/* Pagination Footer */}
      <div className="mt-4">
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(totalCount / pageSize) || 1}
          totalItems={totalCount}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Add / Edit Student Modal Dialog */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#17365D]">
                  {activeStudent ? 'Edit Student Profile' : 'New Student Admission'}
                </h3>
                <p className="text-xs text-[#64748B]">
                  {activeStudent
                    ? `Updating official record for ${activeStudent.admission_number}`
                    : 'Fill official credentials and assign class section.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Form Validation Errors Alert */}
              {Object.keys(formErrors).length > 0 && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> Please correct the following errors:
                  </div>
                  {Object.entries(formErrors).map(([field, err]) => (
                    <div key={field}>
                      • <span className="font-semibold capitalize">{field}</span>:{' '}
                      {Array.isArray(err) ? err.join(', ') : String(err)}
                    </div>
                  ))}
                </div>
              )}

              {/* Personal Information Section */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#17365D] mb-3 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#3B82F6]" /> Personal Information
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="First Name"
                    required
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    placeholder="e.g. Aarav"
                  />
                  <Input
                    label="Last Name"
                    required
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    placeholder="e.g. Sharma"
                  />
                  <Input
                    label="Date of Birth"
                    type="date"
                    required
                    value={formData.date_of_birth}
                    onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                  />
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                      Gender <span className="text-[#DC2626]">*</span>
                    </label>
                    <select
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <Input
                    label="Student Email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="student@school.edu"
                  />
                  <Input
                    label="Student Phone"
                    value={formData.phone_number}
                    onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                    placeholder="e.g. 9876543210"
                  />
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                      Residential Address
                    </label>
                    <textarea
                      rows={2}
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      placeholder="Street address, City, State, PIN code"
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Academic Placement Section */}
              <div className="pt-4 border-t border-[#E2E8F0]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#17365D] mb-3 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#3B82F6]" /> Academic Placement
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Admission Number"
                    required
                    value={formData.admission_number}
                    onChange={(e) => setFormData({ ...formData, admission_number: e.target.value.toUpperCase() })}
                    placeholder="e.g. ADM-2026-104"
                    disabled={!!activeStudent}
                  />
                  <Input
                    label="Roll Number"
                    value={formData.roll_number}
                    onChange={(e) => setFormData({ ...formData, roll_number: e.target.value })}
                    placeholder="e.g. 104"
                  />
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                      Class
                    </label>
                    <select
                      value={formData.class_id}
                      onChange={(e) => {
                        setFormData({
                          ...formData,
                          class_id: e.target.value,
                          class_section: '',
                        });
                      }}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                    >
                      <option value="">Select Academic Class</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                      Section
                    </label>
                    <select
                      value={formData.class_section}
                      onChange={(e) => setFormData({ ...formData, class_section: e.target.value })}
                      disabled={availableFormSections.length === 0}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none disabled:bg-[#F8FAFC]"
                    >
                      <option value="">Select Section</option>
                      {availableFormSections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.academic_class_name} - {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                      Academic Year
                    </label>
                    <select
                      value={formData.academic_year}
                      onChange={(e) => setFormData({ ...formData, academic_year: e.target.value })}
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
                  <Input
                    label="Admission Date"
                    type="date"
                    value={formData.admission_date}
                    onChange={(e) => setFormData({ ...formData, admission_date: e.target.value })}
                  />
                </div>
              </div>

              {/* Parent / Guardian Information (Available during new student enrollment) */}
              {!activeStudent && (
                <div className="pt-4 border-t border-[#E2E8F0]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#17365D] mb-3 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#3B82F6]" /> Parent / Guardian Information
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input
                      label="Guardian Name"
                      value={formData.parent_name}
                      onChange={(e) => setFormData({ ...formData, parent_name: e.target.value })}
                      placeholder="e.g. Rajesh Sharma"
                    />
                    <Input
                      label="Guardian Mobile"
                      value={formData.parent_phone}
                      onChange={(e) => setFormData({ ...formData, parent_phone: e.target.value })}
                      placeholder="e.g. 9876543220"
                    />
                    <div>
                      <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                        Relationship
                      </label>
                      <select
                        value={formData.parent_relationship}
                        onChange={(e) => setFormData({ ...formData, parent_relationship: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                      >
                        <option value="FATHER">Father</option>
                        <option value="MOTHER">Mother</option>
                        <option value="GUARDIAN">Guardian</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Portal Security / Password */}
              <div className="pt-4 border-t border-[#E2E8F0]">
                <Input
                  label={activeStudent ? 'Reset Portal Password (optional)' : 'Initial Portal Password'}
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder={activeStudent ? 'Leave blank to keep unchanged' : 'Default: SchoolERP@123'}
                  helperText="User account will be automatically generated with student role."
                />
              </div>

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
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
                  {actionLoading
                    ? 'Saving...'
                    : activeStudent
                    ? 'Update Student'
                    : 'Confirm Admission'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Profile Detail Drawer */}
      <DetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        title={activeStudent ? activeStudent.full_name : 'Student Details'}
        subtitle={`Official Admission No: ${activeStudent?.admission_number || ''}`}
      >
        {activeStudent && (
          <div className="space-y-6">
            {/* Header Card */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#17365D] text-white flex items-center justify-center font-bold text-xl">
                {activeStudent.first_name[0]}
                {activeStudent.last_name[0]}
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1E293B]">{activeStudent.full_name}</h3>
                <p className="text-xs text-[#64748B]">
                  Admission: {activeStudent.admission_date} • Roll No: {activeStudent.roll_number || 'N/A'}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      activeStudent.is_active
                        ? 'bg-[#16A34A]/10 text-[#16A34A]'
                        : 'bg-[#DC2626]/10 text-[#DC2626]'
                    }`}
                  >
                    {activeStudent.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <span className="text-[11px] font-medium text-[#64748B] bg-white border border-[#E2E8F0] px-2 py-0.5 rounded-full">
                    {activeStudent.status}
                  </span>
                </div>
              </div>
            </div>

            {/* Academic Placement */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Academic Placement
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-white rounded-xl border border-[#E2E8F0]">
                  <span className="text-[#64748B]">Class & Section</span>
                  <div className="font-semibold text-[#1E293B] mt-0.5">
                    {activeStudent.class_section_name}
                  </div>
                </div>
                <div className="p-3 bg-white rounded-xl border border-[#E2E8F0]">
                  <span className="text-[#64748B]">Academic Cycle</span>
                  <div className="font-semibold text-[#1E293B] mt-0.5">
                    {activeStudent.academic_year_name || '2026-2027'}
                  </div>
                </div>
              </div>
            </div>

            {/* Personal Details */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Personal Profile
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B]">Date of Birth</span>
                  <span className="font-semibold text-[#1E293B]">{activeStudent.date_of_birth}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B]">Gender</span>
                  <span className="font-semibold text-[#1E293B] capitalize">{activeStudent.gender?.toLowerCase()}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B]">Contact Phone</span>
                  <span className="font-semibold text-[#1E293B]">{activeStudent.phone_number || 'Not provided'}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B]">Portal Username</span>
                  <span className="font-mono font-semibold text-[#17365D]">@{activeStudent.username}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B] block mb-1">Residential Address</span>
                  <span className="font-medium text-[#1E293B]">{activeStudent.address || 'No address on file'}</span>
                </div>
              </div>
            </div>

            {/* Linked Parent Contacts */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Parent & Guardian Contacts
              </h4>
              {activeStudent.parents && activeStudent.parents.length > 0 ? (
                <div className="space-y-2">
                  {activeStudent.parents.map((p, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-[#E2E8F0] bg-white text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#1E293B]">{p.parent_name}</span>
                        <span className="text-[10px] font-semibold bg-[#3B82F6]/10 text-[#3B82F6] px-2 py-0.5 rounded-md">
                          {p.relationship}
                        </span>
                      </div>
                      <div className="text-[#64748B] flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-[#16A34A]" /> {p.phone_number || 'N/A'}
                      </div>
                      {p.email && (
                        <div className="text-[#64748B] flex items-center gap-1.5">
                          <Mail className="w-3 h-3 text-[#3B82F6]" /> {p.email}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#94A3B8] italic">No parent profiles currently linked to this student.</p>
              )}
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] flex gap-3">
              <Button
                variant="secondary"
                size="md"
                fullWidth
                icon={Edit2}
                onClick={() => {
                  setIsDetailDrawerOpen(false);
                  handleOpenEditModal(activeStudent);
                }}
              >
                Edit Profile
              </Button>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Confirmation Modal for Status Toggle */}
      <ConfirmationModal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        onConfirm={handleConfirmToggleStatus}
        variant={activeStudent?.is_active ? 'warning' : 'info'}
        title={activeStudent?.is_active ? 'Deactivate Student Account' : 'Activate Student Account'}
        message={`Are you sure you want to ${
          activeStudent?.is_active ? 'deactivate' : 'activate'
        } portal access for ${activeStudent?.full_name} (${activeStudent?.admission_number})?`}
        confirmText={activeStudent?.is_active ? 'Yes, Deactivate' : 'Yes, Activate'}
        loading={actionLoading}
      />

      {/* Confirmation Modal for Record Deletion */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title="Purge Student Record"
        message={`Are you sure you want to permanently delete ${activeStudent?.full_name} (${activeStudent?.admission_number})? All related attendance, marks, and portal records will be permanently removed.`}
        confirmText="Yes, Permanently Delete"
        loading={actionLoading}
      />
    </DashboardLayout>
  );
}
