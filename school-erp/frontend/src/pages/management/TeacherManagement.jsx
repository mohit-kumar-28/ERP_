import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Building2,
  BookOpen,
  UserCheck,
  Calendar,
  Phone,
  Mail,
  MapPin,
  AlertCircle,
  GraduationCap,
  Briefcase,
  Shield,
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
import { teacherService } from '../../services/academicService';

export default function TeacherManagement() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedDesignation, setSelectedDesignation] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 15;

  // Modals & Drawers
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);

  const [activeTeacher, setActiveTeacher] = useState(null);
  const [formData, setFormData] = useState({
    employee_id: '',
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    qualification: '',
    designation: 'Senior Faculty',
    joining_date: new Date().toISOString().split('T')[0],
    address: '',
    password: '',
  });

  const [formErrors, setFormErrors] = useState({});
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchTeachers = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchQuery || undefined,
        is_active: selectedStatus !== '' ? selectedStatus === 'active' : undefined,
        designation: selectedDesignation || undefined,
        page: currentPage,
      };
      const response = await teacherService.getAll(params);
      if (response.results) {
        setTeachers(response.results);
        setTotalCount(response.count);
      } else {
        setTeachers(response);
        setTotalCount(response.length);
      }
    } catch (err) {
      showToast('Failed to load faculty roster.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, [searchQuery, selectedStatus, selectedDesignation, currentPage]);

  const handleOpenCreateModal = () => {
    setActiveTeacher(null);
    setFormErrors({});
    setFormData({
      employee_id: '',
      first_name: '',
      last_name: '',
      email: '',
      phone_number: '',
      qualification: '',
      designation: 'Senior Faculty',
      joining_date: new Date().toISOString().split('T')[0],
      address: '',
      password: 'SchoolERP@123',
    });
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (teacher) => {
    setActiveTeacher(teacher);
    setFormErrors({});
    setFormData({
      employee_id: teacher.employee_id,
      first_name: teacher.first_name,
      last_name: teacher.last_name,
      email: teacher.email || '',
      phone_number: teacher.phone_number || '',
      qualification: teacher.qualification,
      designation: teacher.designation || 'Teacher',
      joining_date: teacher.joining_date,
      address: teacher.address || '',
      password: '',
    });
    setIsFormModalOpen(true);
  };

  const handleOpenDetailDrawer = (teacher) => {
    setActiveTeacher(teacher);
    setIsDetailDrawerOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormErrors({});
    setActionLoading(true);

    try {
      const payload = {
        employee_id: formData.employee_id.trim().toUpperCase(),
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        email: formData.email.trim() || undefined,
        phone_number: formData.phone_number.trim(),
        qualification: formData.qualification.trim(),
        designation: formData.designation.trim(),
        joining_date: formData.joining_date,
        address: formData.address.trim(),
      };

      if (!activeTeacher) {
        payload.password = formData.password || 'SchoolERP@123';
        await teacherService.create(payload);
        showToast('Faculty member onboarded and credentials created successfully.');
      } else {
        if (formData.password) {
          payload.password = formData.password;
        }
        await teacherService.update(activeTeacher.id, payload);
        showToast('Faculty profile updated successfully.');
      }

      setIsFormModalOpen(false);
      fetchTeachers();
    } catch (err) {
      if (err.response?.data) {
        setFormErrors(err.response.data);
      } else {
        showToast('Operation failed. Please verify entries.', 'error');
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!activeTeacher) return;
    setActionLoading(true);
    try {
      await teacherService.toggleStatus(activeTeacher.id);
      showToast(
        `Faculty account ${
          activeTeacher.is_active ? 'deactivated' : 'activated'
        } successfully.`
      );
      setIsStatusModalOpen(false);
      fetchTeachers();
    } catch (err) {
      showToast('Could not modify faculty status.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeTeacher) return;
    setActionLoading(true);
    try {
      await teacherService.delete(activeTeacher.id);
      showToast('Faculty record removed successfully.');
      setIsDeleteModalOpen(false);
      fetchTeachers();
    } catch (err) {
      showToast('Could not delete faculty record. They may have active course assignments.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    {
      key: 'employee_id',
      label: 'Employee ID',
      render: (val) => (
        <span className="font-mono text-xs font-bold text-[#17365D] bg-[#17365D]/10 px-2.5 py-1 rounded-md">
          {val}
        </span>
      ),
    },
    {
      key: 'full_name',
      label: 'Faculty Member',
      render: (val, row) => (
        <div>
          <div className="font-semibold text-[#1E293B]">{val}</div>
          <div className="text-xs text-[#64748B]">{row.email || `@${row.username}`}</div>
        </div>
      ),
    },
    {
      key: 'designation',
      label: 'Designation',
      render: (val) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E293B]">
          <Briefcase className="w-3.5 h-3.5 text-[#3B82F6]" />
          {val || 'Teacher'}
        </span>
      ),
    },
    {
      key: 'qualification',
      label: 'Qualification',
      render: (val) => (
        <span className="text-xs font-medium text-[#64748B]">{val || '—'}</span>
      ),
    },
    {
      key: 'phone_number',
      label: 'Contact',
      render: (val) => (
        <span className="text-xs font-mono text-[#64748B]">{val || '—'}</span>
      ),
    },
    {
      key: 'assigned_classes',
      label: 'Assigned Classes',
      render: (classes) => (
        <div className="flex flex-wrap gap-1 max-w-[200px]">
          {classes && classes.length > 0 ? (
            classes.map((cls, idx) => (
              <span
                key={idx}
                className="text-[11px] font-semibold bg-[#F1F5F9] text-[#17365D] px-2 py-0.5 rounded-md"
              >
                {cls}
              </span>
            ))
          ) : (
            <span className="text-xs text-[#94A3B8] italic">None</span>
          )}
        </div>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (isActive) => (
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
          {isActive ? 'Active' : 'Inactive'}
        </span>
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
            title="Edit Faculty Details"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTeacher(row);
              setIsStatusModalOpen(true);
            }}
            className={`p-1.5 rounded-lg transition-colors ${
              row.is_active
                ? 'text-[#64748B] hover:text-[#DC2626] hover:bg-red-50'
                : 'text-[#64748B] hover:text-[#16A34A] hover:bg-green-50'
            }`}
            title={row.is_active ? 'Deactivate Teacher' : 'Activate Teacher'}
          >
            <UserCheck className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTeacher(row);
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
        title="Teacher & Faculty Management"
        subtitle="Manage teaching staff directory, qualifications, designations, and classroom assignments."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Teachers' }]}
        badge="Faculty Roster"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Plus}
            onClick={handleOpenCreateModal}
          >
            Add New Faculty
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
          title="Total Faculty"
          value={totalCount}
          subtitle="Registered staff"
          icon={Users}
          iconColor="text-[#17365D]"
          iconBg="bg-[#17365D]/10"
        />
        <StatCard
          title="Active Teachers"
          value={teachers.filter((t) => t.is_active).length}
          subtitle="Engaged in teaching"
          icon={UserCheck}
          iconColor="text-[#16A34A]"
          iconBg="bg-[#16A34A]/10"
        />
        <StatCard
          title="Class In-Charges"
          value={teachers.filter((t) => t.assigned_classes?.length > 0).length}
          subtitle="Assigned sections"
          icon={Building2}
          iconColor="text-[#245A81]"
          iconBg="bg-[#245A81]/10"
        />
        <StatCard
          title="Subjects Handled"
          value={Array.from(new Set(teachers.flatMap((t) => t.assigned_subjects || []))).length}
          subtitle="Distinct curricula"
          icon={BookOpen}
          iconColor="text-[#3B82F6]"
          iconBg="bg-[#3B82F6]/10"
        />
      </div>

      {/* Search and Filters Bar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search faculty by name, employee ID, email, qualification..."
            />
          </div>
          <div>
            <FilterDropdown
              value={selectedStatus}
              onChange={setSelectedStatus}
              options={[
                { value: 'active', label: 'Active Faculty' },
                { value: 'inactive', label: 'Inactive / Suspended' },
              ]}
              placeholder="All Statuses"
            />
          </div>
        </div>
      </Card>

      {/* Main Teachers Table */}
      <DataTable
        columns={columns}
        data={teachers}
        loading={loading}
        emptyTitle="No Faculty Members Found"
        emptyMessage="Try adjusting your search keywords, or onboard a new teacher."
        emptyAction={
          <Button variant="primary" size="sm" icon={Plus} onClick={handleOpenCreateModal}>
            Add Faculty Member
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

      {/* Add / Edit Faculty Modal Dialog */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#17365D]">
                  {activeTeacher ? 'Edit Faculty Record' : 'Onboard Faculty Member'}
                </h3>
                <p className="text-xs text-[#64748B]">
                  {activeTeacher
                    ? `Updating employment profile for ${activeTeacher.employee_id}`
                    : 'Assign official employee identifier and portal access.'}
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

              {/* Personal Details */}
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
                    placeholder="e.g. Ramesh"
                  />
                  <Input
                    label="Last Name"
                    required
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    placeholder="e.g. Sharma"
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="ramesh@school.edu"
                  />
                  <Input
                    label="Phone Number"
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
                      placeholder="Residential address details"
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Employment & Academic Qualifications */}
              <div className="pt-4 border-t border-[#E2E8F0]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#17365D] mb-3 flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-[#3B82F6]" /> Employment & Qualifications
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Employee ID"
                    required
                    value={formData.employee_id}
                    onChange={(e) => setFormData({ ...formData, employee_id: e.target.value.toUpperCase() })}
                    placeholder="e.g. EMP-2026-05"
                    disabled={!!activeTeacher}
                  />
                  <Input
                    label="Designation"
                    required
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    placeholder="e.g. PGT Mathematics"
                  />
                  <Input
                    label="Qualification"
                    required
                    value={formData.qualification}
                    onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                    placeholder="e.g. M.Sc, B.Ed"
                  />
                  <Input
                    label="Joining Date"
                    type="date"
                    required
                    value={formData.joining_date}
                    onChange={(e) => setFormData({ ...formData, joining_date: e.target.value })}
                  />
                </div>
              </div>

              {/* Portal Security / Password */}
              <div className="pt-4 border-t border-[#E2E8F0]">
                <Input
                  label={activeTeacher ? 'Reset Portal Password (optional)' : 'Initial Portal Password'}
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder={activeTeacher ? 'Leave blank to keep unchanged' : 'Default: SchoolERP@123'}
                  helperText="User account will be automatically generated with teacher role."
                />
              </div>

              {/* Action buttons */}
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
                    : activeTeacher
                    ? 'Update Faculty'
                    : 'Confirm Onboarding'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Teacher Profile Detail Drawer */}
      <DetailDrawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        title={activeTeacher ? activeTeacher.full_name : 'Faculty Details'}
        subtitle={`Employee ID: ${activeTeacher?.employee_id || ''}`}
      >
        {activeTeacher && (
          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#17365D] text-white flex items-center justify-center font-bold text-xl">
                {activeTeacher.first_name[0]}
                {activeTeacher.last_name[0]}
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1E293B]">{activeTeacher.full_name}</h3>
                <p className="text-xs text-[#64748B]">
                  {activeTeacher.designation} • Joined {activeTeacher.joining_date}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      activeTeacher.is_active
                        ? 'bg-[#16A34A]/10 text-[#16A34A]'
                        : 'bg-[#DC2626]/10 text-[#DC2626]'
                    }`}
                  >
                    {activeTeacher.is_active ? 'Active' : 'Inactive'}
                  </span>
                  <span className="text-[11px] font-semibold text-[#17365D] bg-white border border-[#E2E8F0] px-2 py-0.5 rounded-full">
                    {activeTeacher.qualification}
                  </span>
                </div>
              </div>
            </div>

            {/* Teaching Assignments */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Active Classroom & Subject Assignments
              </h4>
              <div className="space-y-3">
                <div className="p-3 bg-white rounded-xl border border-[#E2E8F0]">
                  <span className="text-xs text-[#64748B] block mb-1.5 font-medium">Classes Taught:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeTeacher.assigned_classes && activeTeacher.assigned_classes.length > 0 ? (
                      activeTeacher.assigned_classes.map((cls, idx) => (
                        <span
                          key={idx}
                          className="text-xs font-semibold bg-[#17365D]/10 text-[#17365D] px-2.5 py-1 rounded-lg"
                        >
                          {cls}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[#94A3B8] italic">No active classes assigned</span>
                    )}
                  </div>
                </div>

                <div className="p-3 bg-white rounded-xl border border-[#E2E8F0]">
                  <span className="text-xs text-[#64748B] block mb-1.5 font-medium">Subjects Handled:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeTeacher.assigned_subjects && activeTeacher.assigned_subjects.length > 0 ? (
                      activeTeacher.assigned_subjects.map((sub, idx) => (
                        <span
                          key={idx}
                          className="text-xs font-semibold bg-[#3B82F6]/10 text-[#3B82F6] px-2.5 py-1 rounded-lg"
                        >
                          {sub}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-[#94A3B8] italic">No active subjects assigned</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Contact & Account */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Contact & Credentials
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B]">Contact Phone</span>
                  <span className="font-semibold text-[#1E293B]">{activeTeacher.phone_number || 'N/A'}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B]">Official Email</span>
                  <span className="font-semibold text-[#1E293B]">{activeTeacher.email || 'N/A'}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B]">Portal Username</span>
                  <span className="font-mono font-semibold text-[#17365D]">@{activeTeacher.username}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8FAFC]">
                  <span className="text-[#64748B] block mb-1">Residential Address</span>
                  <span className="font-medium text-[#1E293B]">{activeTeacher.address || 'No address provided'}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0]">
              <Button
                variant="secondary"
                size="md"
                fullWidth
                icon={Edit2}
                onClick={() => {
                  setIsDetailDrawerOpen(false);
                  handleOpenEditModal(activeTeacher);
                }}
              >
                Edit Faculty Details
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
        variant={activeTeacher?.is_active ? 'warning' : 'info'}
        title={activeTeacher?.is_active ? 'Deactivate Teacher Account' : 'Activate Teacher Account'}
        message={`Are you sure you want to ${
          activeTeacher?.is_active ? 'deactivate' : 'activate'
        } portal access for ${activeTeacher?.full_name} (${activeTeacher?.employee_id})?`}
        confirmText={activeTeacher?.is_active ? 'Yes, Deactivate' : 'Yes, Activate'}
        loading={actionLoading}
      />

      {/* Confirmation Modal for Record Deletion */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        variant="danger"
        title="Purge Faculty Record"
        message={`Are you sure you want to permanently delete ${activeTeacher?.full_name} (${activeTeacher?.employee_id})? Course assignments and timetable entries must be unlinked first.`}
        confirmText="Yes, Permanently Delete"
        loading={actionLoading}
      />
    </DashboardLayout>
  );
}
