import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Edit3,
  KeyRound,
  Power,
  Eye,
  Copy,
  Check,
  AlertTriangle,
  Link2,
  BookOpen,
  Building2,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import EmptyState from '../../components/dashboard/EmptyState';
import { userManagementService } from '../../services/userManagementService';
import api from '../../services/api';

const DEFAULT_CLASSES = [
  'Nursery (Nur)',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
];

const DEFAULT_SECTIONS = ['A', 'B', 'C', 'D'];

const DEFAULT_SUBJECTS = [
  'English',
  'Hindi',
  'Maths',
  'Science',
  'SST',
  'Computer',
  'GK',
  'Mother Teacher',
];

const ROLE_BADGE = {
  PRINCIPAL: 'bg-[#17365D] text-white',
  TEACHER: 'bg-[#245A81]/10 text-[#245A81]',
  STUDENT: 'bg-[#3B82F6]/10 text-[#3B82F6]',
  PARENT: 'bg-emerald-50 text-emerald-700',
};

function normalizePhone(raw) {
  if (!raw) return '';
  let c = String(raw).trim().replace(/[\s\-()]+/g, '');
  if (c.startsWith('+91') && c.length === 13) c = c.slice(3);
  else if (c.startsWith('91') && c.length === 12) c = c.slice(2);
  else if (c.startsWith('0') && c.length === 11) c = c.slice(1);
  return c;
}

function isValidIndianPhone(raw) {
  return /^[6-9]\d{9}$/.test(normalizePhone(raw));
}

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');

  // Catalog & Reference Data
  const [catalog, setCatalog] = useState({
    standard_classes: DEFAULT_CLASSES,
    standard_sections: DEFAULT_SECTIONS,
    standard_subjects: DEFAULT_SUBJECTS,
    classes: [],
    subjects: [],
    students: [],
  });

  // Filters
  const [filters, setFilters] = useState({
    search: '',
    role: '',
    is_active: '',
    class_id: '',
    section_id: '',
    page: 1,
  });

  // Modals
  const [createRole, setCreateRole] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [assignTeacherTarget, setAssignTeacherTarget] = useState(null);
  const [assignStudentTarget, setAssignStudentTarget] = useState(null);
  const [linkParentTarget, setLinkParentTarget] = useState(null);

  // One-time temporary credential modal
  const [oneTimeCreds, setOneTimeCreds] = useState(null);
  const [copiedField, setCopiedField] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Create form state
  const [createForm, setCreateForm] = useState({
    username: '',
    first_name: '',
    last_name: '',
    email: '',
    phone_number: '',
    generate_temp_password: true,
    initial_password: '',
    // Teacher
    employee_id: '',
    qualification: 'B.Ed',
    designation: 'Teacher',
    class_subject_assignments: [], // [{ class_name, section_name, subjects: [] }]
    // Student
    admission_number: '',
    roll_number: '',
    date_of_birth: '2012-01-01',
    gender: 'MALE',
    class_name: 'Class 1',
    section_name: 'A',
    parent_phone: '',
    // Parent
    occupation: '',
    relationship: 'FATHER',
    student_ids: [],
  });

  const [editForm, setEditForm] = useState({});
  const [resetForm, setResetForm] = useState({ generate_temp_password: true, new_password: '' });
  const [teacherAssignList, setTeacherAssignList] = useState([]);
  const [studentAssignForm, setStudentAssignForm] = useState({ class_name: 'Class 1', section_name: 'A', roll_number: '' });
  const [linkForm, setLinkForm] = useState({ student_ids: [], relationship: 'FATHER' });

  const loadCatalog = async () => {
    try {
      const data = await userManagementService.getCatalog();
      setCatalog({
        standard_classes: data.standard_classes || DEFAULT_CLASSES,
        standard_sections: data.standard_sections || DEFAULT_SECTIONS,
        standard_subjects: data.standard_subjects || DEFAULT_SUBJECTS,
        classes: data.classes || [],
        subjects: data.subjects || [],
        students: data.students || [],
      });
    } catch {
      // Keep default constants if catalog request fails
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) params[k] = v;
      });
      const data = await userManagementService.getUsers(params);
      setUsers(data.results || data || []);
      setTotalCount(data.count ?? (data.results || data || []).length);
      setHasNext(Boolean(data.next));
      setHasPrev(Boolean(data.previous));
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load user accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [filters.role, filters.is_active, filters.class_id, filters.section_id, filters.page]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const copyToClipboard = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 2000);
  };

  // Dynamic sections for a selected class name
  const getSectionsForClass = (className) => {
    const dbClass = catalog.classes.find((c) => c.name.toLowerCase() === (className || '').toLowerCase());
    const dbSecNames = dbClass?.sections?.map((s) => s.name) || [];
    const merged = [...dbSecNames];
    catalog.standard_sections.forEach((sec) => {
      if (!merged.some((m) => m.toLowerCase() === sec.toLowerCase())) {
        merged.push(sec);
      }
    });
    return merged;
  };

  const allClassOptions = (() => {
    const merged = [...catalog.standard_classes];
    catalog.classes.forEach((c) => {
      if (!merged.some((m) => m.toLowerCase() === c.name.toLowerCase())) {
        merged.push(c.name);
      }
    });
    return merged;
  })();

  const allSubjectOptions = (() => {
    const merged = [...catalog.standard_subjects];
    catalog.subjects.forEach((s) => {
      if (!merged.some((m) => m.toLowerCase() === s.name.toLowerCase())) {
        merged.push(s.name);
      }
    });
    return merged;
  })();

  const openCreateModal = (role) => {
    setCreateRole(role);
    setFormError('');
    setError('');
    setCreateForm({
      username: '',
      first_name: '',
      last_name: '',
      email: '',
      phone_number: '',
      generate_temp_password: true,
      initial_password: '',
      employee_id: '',
      qualification: 'B.Ed',
      designation: 'Teacher',
      class_subject_assignments: [],
      admission_number: '',
      roll_number: '',
      date_of_birth: '2012-01-01',
      gender: 'MALE',
      class_name: 'Class 1',
      section_name: 'A',
      parent_phone: '',
      occupation: '',
      relationship: 'FATHER',
      student_ids: [],
    });
  };

  const toggleTeacherClass = (className, isModalAssign = false) => {
    const updater = (prevList) => {
      const exists = prevList.some((item) => item.class_name === className);
      if (exists) {
        return prevList.filter((item) => item.class_name !== className);
      }
      const defaultSec = getSectionsForClass(className)[0] || 'A';
      return [...prevList, { class_name: className, section_name: defaultSec, subjects: [] }];
    };

    if (isModalAssign) {
      setTeacherAssignList((prev) => updater(prev));
    } else {
      setCreateForm((prev) => ({
        ...prev,
        class_subject_assignments: updater(prev.class_subject_assignments),
      }));
    }
  };

  const toggleTeacherClassSubject = (className, subjectName, isModalAssign = false) => {
    const updater = (prevList) =>
      prevList.map((item) => {
        if (item.class_name !== className) return item;
        const hasSubj = item.subjects.includes(subjectName);
        return {
          ...item,
          subjects: hasSubj
            ? item.subjects.filter((s) => s !== subjectName)
            : [...item.subjects, subjectName],
        };
      });

    if (isModalAssign) {
      setTeacherAssignList((prev) => updater(prev));
    } else {
      setCreateForm((prev) => ({
        ...prev,
        class_subject_assignments: updater(prev.class_subject_assignments),
      }));
    }
  };

  const updateTeacherClassSection = (className, sectionName, isModalAssign = false) => {
    const updater = (prevList) =>
      prevList.map((item) => (item.class_name === className ? { ...item, section_name: sectionName } : item));
    if (isModalAssign) {
      setTeacherAssignList((prev) => updater(prev));
    } else {
      setCreateForm((prev) => ({
        ...prev,
        class_subject_assignments: updater(prev.class_subject_assignments),
      }));
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setError('');

    // Frontend validations
    if (!isValidIndianPhone(createForm.phone_number)) {
      setFormError(`Please enter a valid 10-digit ${createRole.toLowerCase()} phone number (starting with 6-9).`);
      return;
    }

    if (createRole === 'STUDENT') {
      if (!isValidIndianPhone(createForm.parent_phone)) {
        setFormError('Please enter a valid 10-digit Parent Phone Number (starting with 6-9).');
        return;
      }
      if (!createForm.class_name || !createForm.section_name) {
        setFormError('Please select both Class and Section for the student.');
        return;
      }
    }

    if (createRole === 'PARENT') {
      if (createForm.student_ids.length === 0) {
        setFormError('Please select at least one student to link with this parent account.');
        return;
      }
      const normParentPhone = normalizePhone(createForm.phone_number);
      for (const sid of createForm.student_ids) {
        const stu = catalog.students.find((s) => String(s.id) === String(sid));
        if (!stu || !stu.parent_phone || normalizePhone(stu.parent_phone) !== normParentPhone) {
          setFormError(
            `Parent phone number (${normParentPhone}) does not match the stored parent phone number for ${stu?.full_name || 'selected student'}.`
          );
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        role: createRole,
        username: createForm.username.trim(),
        first_name: createForm.first_name.trim(),
        last_name: createForm.last_name.trim(),
        email: createForm.email.trim(),
        phone_number: normalizePhone(createForm.phone_number),
        generate_temp_password: createForm.generate_temp_password,
        initial_password: createForm.generate_temp_password ? '' : createForm.initial_password,
      };
      if (createRole === 'TEACHER') {
        payload.employee_id = createForm.employee_id.trim();
        payload.qualification = createForm.qualification.trim();
        payload.designation = createForm.designation.trim();
        payload.class_subject_assignments = createForm.class_subject_assignments;
      } else if (createRole === 'STUDENT') {
        payload.admission_number = createForm.admission_number.trim();
        payload.roll_number = createForm.roll_number.trim();
        payload.date_of_birth = createForm.date_of_birth;
        payload.gender = createForm.gender;
        payload.class_name = createForm.class_name;
        payload.section_name = createForm.section_name;
        payload.parent_phone = normalizePhone(createForm.parent_phone);
      } else if (createRole === 'PARENT') {
        payload.occupation = createForm.occupation.trim();
        payload.relationship = createForm.relationship;
        payload.student_ids = createForm.student_ids.map(Number);
      }

      const created = await userManagementService.createUser(payload);
      setCreateRole(null);
      setOneTimeCreds({
        title: `${createRole} Account Created`,
        username: created.username,
        temporary_password: created.temporary_password,
        full_name: created.full_name,
      });
      await Promise.all([loadUsers(), loadCatalog()]);
    } catch (err) {
      const d = err.response?.data;
      setFormError(typeof d === 'string' ? d : d?.detail || Object.values(d || {}).flat().join(' ') || 'Account creation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (u) => {
    setEditTarget(u);
    setEditForm({
      first_name: u.first_name || '',
      last_name: u.last_name || '',
      email: u.email || '',
      phone_number: u.phone_number || '',
      qualification: u.profile_summary?.qualification || '',
      designation: u.profile_summary?.designation || '',
      occupation: u.profile_summary?.occupation || '',
      roll_number: u.profile_summary?.roll_number || '',
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userManagementService.updateUser(editTarget.id, editForm);
      setEditTarget(null);
      showToast('User details updated.');
      loadUsers();
    } catch (err) {
      const d = err.response?.data;
      setError(d?.detail || Object.values(d || {}).flat().join(' ') || 'Update failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await userManagementService.toggleActive(u.id);
      showToast(`${u.username} ${u.is_active ? 'deactivated' : 'activated'}.`);
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.detail || 'Status update failed.');
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await userManagementService.resetPassword(resetTarget.id, {
        generate_temp_password: resetForm.generate_temp_password,
        new_password: resetForm.generate_temp_password ? '' : resetForm.new_password,
      });
      setResetTarget(null);
      setOneTimeCreds({
        title: 'Password Reset Complete',
        username: res.username,
        temporary_password: res.temporary_password,
        full_name: resetTarget.full_name,
      });
      loadUsers();
    } catch (err) {
      const d = err.response?.data;
      setError(d?.detail || Object.values(d || {}).flat().join(' ') || 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const openAssignTeacherModal = (u) => {
    setAssignTeacherTarget(u);
    const grouped = {};
    (u.profile_summary?.assignments || []).forEach((a) => {
      const cls = a.class_name || a.section;
      if (!grouped[cls]) {
        grouped[cls] = { class_name: cls, section_name: a.section_name || 'A', subjects: [] };
      }
      if (!grouped[cls].subjects.includes(a.subject)) {
        grouped[cls].subjects.push(a.subject);
      }
    });
    setTeacherAssignList(Object.values(grouped));
  };

  const handleAssignTeacherSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userManagementService.assignTeacher(assignTeacherTarget.id, {
        class_subject_assignments: teacherAssignList,
        replace: true,
      });
      setAssignTeacherTarget(null);
      showToast('Teacher class-subject assignments updated.');
      await Promise.all([loadUsers(), loadCatalog()]);
    } catch (err) {
      setError(err.response?.data?.detail || 'Assignment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignStudentSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userManagementService.assignStudentClass(assignStudentTarget.id, {
        class_name: studentAssignForm.class_name,
        section_name: studentAssignForm.section_name,
        roll_number: studentAssignForm.roll_number,
      });
      setAssignStudentTarget(null);
      showToast('Student assigned to class section.');
      await Promise.all([loadUsers(), loadCatalog()]);
    } catch (err) {
      setError(err.response?.data?.detail || 'Class assignment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLinkChildrenSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userManagementService.linkChildren(linkParentTarget.id, {
        student_ids: linkForm.student_ids.map(Number),
        relationship: linkForm.relationship,
      });
      setLinkParentTarget(null);
      showToast('Parent linked to selected children.');
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.detail || 'Parent-child linking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderTeacherClassSubjectBuilder = (assignmentsList, isModalAssign = false) => (
    <div className="space-y-3">
      <div>
        <label className="block font-bold text-[#1E293B] mb-1.5">
          Assign Classes (Select multiple classes)
        </label>
        <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
          {allClassOptions.map((clsName) => {
            const selected = assignmentsList.some((a) => a.class_name === clsName);
            return (
              <button
                key={clsName}
                type="button"
                onClick={() => toggleTeacherClass(clsName, isModalAssign)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#17365D] text-white border-[#17365D]'
                    : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#245A81]'
                }`}
              >
                {clsName}
              </button>
            );
          })}
        </div>
      </div>

      {assignmentsList.length > 0 && (
        <div className="space-y-2.5">
          <label className="block font-bold text-[#1E293B]">
            Assign Subjects Per Class (Independent for each class)
          </label>
          {assignmentsList.map((item) => (
            <div key={item.class_name} className="p-3 rounded-xl border border-[#E2E8F0] bg-white space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#17365D]">{item.class_name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#64748B]">Section:</span>
                  <select
                    value={item.section_name}
                    onChange={(e) => updateTeacherClassSection(item.class_name, e.target.value, isModalAssign)}
                    className="px-2 py-1 rounded-lg border border-[#E2E8F0] text-[11px] bg-white"
                  >
                    {getSectionsForClass(item.class_name).map((sec) => (
                      <option key={sec} value={sec}>Section {sec}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {allSubjectOptions.map((subj) => {
                  const active = item.subjects.includes(subj);
                  return (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => toggleTeacherClassSubject(item.class_name, subj, isModalAssign)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#245A81] text-white border-[#245A81]'
                          : 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0] hover:border-[#245A81]'
                      }`}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <DashboardLayout>
      <PageHeader
        title="School User & Account Management"
        subtitle="Create Teacher, Student, and Parent accounts, assign classes & subjects, link parents, and manage credentials."
        breadcrumbs={[{ label: 'Principal' }, { label: 'User Accounts' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => openCreateModal('TEACHER')}>
              <UserPlus className="w-4 h-4 mr-1" /> Add Teacher
            </Button>
            <Button variant="primary" size="sm" onClick={() => openCreateModal('STUDENT')}>
              <UserPlus className="w-4 h-4 mr-1" /> Add Student
            </Button>
            <Button variant="outline" size="sm" onClick={() => openCreateModal('PARENT')}>
              <UserPlus className="w-4 h-4 mr-1" /> Add Parent
            </Button>
          </div>
        }
      />

      {toast && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> {toast}</span>
          <button onClick={() => setToast('')} className="font-bold">Dismiss</button>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</span>
          <button onClick={() => setError('')} className="font-bold">Dismiss</button>
        </div>
      )}

      {/* Search & Filters */}
      <Card className="p-4 border border-[#E2E8F0] mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search name, username, email, ID..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && loadUsers()}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0]"
            />
          </div>

          <select
            value={filters.role}
            onChange={(e) => setFilters({ ...filters, role: e.target.value, page: 1 })}
            className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
          >
            <option value="">All Roles</option>
            <option value="PRINCIPAL">Principal</option>
            <option value="TEACHER">Teacher</option>
            <option value="STUDENT">Student</option>
            <option value="PARENT">Parent</option>
          </select>

          <select
            value={filters.class_id}
            onChange={(e) => setFilters({ ...filters, class_id: e.target.value, page: 1 })}
            className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
          >
            <option value="">All Classes</option>
            {catalog.classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={filters.is_active}
            onChange={(e) => setFilters({ ...filters, is_active: e.target.value, page: 1 })}
            className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
          >
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>

          <Button variant="primary" size="sm" onClick={loadUsers}>
            Search
          </Button>
        </div>
      </Card>

      {/* Users Table */}
      <Card className="p-5 border border-[#E2E8F0] overflow-x-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-[#17365D]">Institutional Accounts ({totalCount})</h3>
        </div>

        {loading ? (
          <LoadingState message="Loading user accounts..." />
        ) : users.length === 0 ? (
          <EmptyState title="No Accounts Found" message="No user accounts match your current search or filters." icon={Users} />
        ) : (
          <>
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 px-3">Name & Username</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Profile / Assignment</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-3">
                      <div className="font-bold text-[#1E293B]">{u.full_name}</div>
                      <div className="text-[11px] text-[#64748B]">@{u.username} {u.phone_number ? `• ${u.phone_number}` : ''}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${ROLE_BADGE[u.role] || 'bg-slate-100'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[#475569]">
                      {u.role === 'STUDENT' && (
                        <div>
                          <div>{u.profile_summary?.admission_number} • {u.profile_summary?.class_section}</div>
                          {u.profile_summary?.parent_phone && (
                            <div className="text-[11px] text-[#64748B]">Parent Ph: {u.profile_summary.parent_phone}</div>
                          )}
                        </div>
                      )}
                      {u.role === 'TEACHER' && (
                        <div>
                          <div>{u.profile_summary?.employee_id} • {u.profile_summary?.assignments?.length || 0} subject(s)</div>
                          {u.profile_summary?.assignments?.length > 0 && (
                            <div className="text-[11px] text-[#64748B] truncate max-w-xs">
                              {u.profile_summary.assignments.map((a) => `${a.class_name || a.section}: ${a.subject}`).join(' | ')}
                            </div>
                          )}
                        </div>
                      )}
                      {u.role === 'PARENT' && (
                        <span>{u.profile_summary?.children?.length || 0} linked child(ren)</span>
                      )}
                      {u.role === 'PRINCIPAL' && <span>Administrator</span>}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col gap-1">
                        <span className={`inline-block w-fit text-[10px] font-bold px-2 py-0.5 rounded-full ${u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                        {u.must_change_password && (
                          <span className="text-[10px] font-semibold text-amber-700">Temp Password Pending</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex justify-end flex-wrap gap-1.5">
                        <button onClick={() => setDetailTarget(u)} title="Account Details" className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer">
                          <Eye className="w-3.5 h-3.5 text-[#17365D]" />
                        </button>
                        <button onClick={() => openEditModal(u)} title="Edit User" className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer">
                          <Edit3 className="w-3.5 h-3.5 text-[#245A81]" />
                        </button>
                        {u.role === 'TEACHER' && (
                          <button
                            onClick={() => openAssignTeacherModal(u)}
                            title="Assign Classes & Subjects"
                            className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#3B82F6]" />
                          </button>
                        )}
                        {u.role === 'STUDENT' && (
                          <button
                            onClick={() => {
                              setAssignStudentTarget(u);
                              setStudentAssignForm({
                                class_name: u.profile_summary?.class_name || 'Class 1',
                                section_name: u.profile_summary?.section_name || 'A',
                                roll_number: u.profile_summary?.roll_number || '',
                              });
                            }}
                            title="Assign Class & Section"
                            className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer"
                          >
                            <Building2 className="w-3.5 h-3.5 text-[#3B82F6]" />
                          </button>
                        )}
                        {u.role === 'PARENT' && (
                          <button
                            onClick={() => {
                              setLinkParentTarget(u);
                              setLinkForm({ student_ids: [], relationship: 'FATHER' });
                            }}
                            title="Link Children"
                            className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5 text-emerald-700" />
                          </button>
                        )}
                        {u.role !== 'PRINCIPAL' && (
                          <>
                            <button
                              onClick={() => {
                                setResetTarget(u);
                                setResetForm({ generate_temp_password: true, new_password: '' });
                              }}
                              title="Reset Password"
                              className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                            </button>
                            <button
                              onClick={() => handleToggleActive(u)}
                              title={u.is_active ? 'Deactivate Account' : 'Activate Account'}
                              className="p-1.5 rounded-lg border border-[#E2E8F0] hover:bg-[#F5F7FB] cursor-pointer"
                            >
                              <Power className={`w-3.5 h-3.5 ${u.is_active ? 'text-red-600' : 'text-emerald-600'}`} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#F1F5F9] text-xs">
              <span className="text-[#64748B]">Page {filters.page}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={!hasPrev} onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}>
                  <ChevronLeft className="w-4 h-4" /> Prev
                </Button>
                <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>
                  Next <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* One-Time Temporary Credentials Modal */}
      {oneTimeCreds && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <h3 className="text-base font-extrabold text-[#17365D]">{oneTimeCreds.title}</h3>
              <button onClick={() => setOneTimeCreds(null)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="py-4 space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span><strong>Important:</strong> Copy and share these credentials securely now. The temporary password will <strong>not be shown again</strong>.</span>
              </div>

              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <div className="text-[#64748B]">Username</div>
                  <div className="font-bold text-sm text-[#17365D]">{oneTimeCreds.username}</div>
                </div>
                <Button variant="outline" size="sm" onClick={() => copyToClipboard(oneTimeCreds.username, 'username')}>
                  {copiedField === 'username' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </Button>
              </div>

              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <div className="text-[#64748B]">Temporary Password</div>
                  <div className="font-mono font-bold text-sm text-[#17365D]">{oneTimeCreds.temporary_password}</div>
                </div>
                <Button variant="outline" size="sm" onClick={() => copyToClipboard(oneTimeCreds.temporary_password, 'password')}>
                  {copiedField === 'password' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </Button>
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setOneTimeCreds(null)}>Done</Button>
            </div>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {createRole && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <h3 className="text-base font-extrabold text-[#17365D]">Create {createRole} Account</h3>
              <button onClick={() => setCreateRole(null)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            {formError && (
              <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4 pt-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">First Name *</label>
                  <input required type="text" value={createForm.first_name} onChange={(e) => setCreateForm({ ...createForm, first_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Last Name</label>
                  <input type="text" value={createForm.last_name} onChange={(e) => setCreateForm({ ...createForm, last_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Username (blank = auto-generate)</label>
                  <input type="text" value={createForm.username} onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Email</label>
                  <input type="email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                </div>
                <div>
                  <label className="block font-bold mb-1">
                    {createRole === 'STUDENT' ? 'Student Phone Number *' : createRole === 'TEACHER' ? 'Teacher Phone Number *' : 'Parent Phone Number *'}
                  </label>
                  <input
                    required
                    type="tel"
                    placeholder="10-digit mobile (e.g. 9876543210)"
                    value={createForm.phone_number}
                    onChange={(e) => setCreateForm({ ...createForm, phone_number: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>

                {createRole === 'TEACHER' && (
                  <>
                    <div>
                      <label className="block font-bold mb-1">Employee ID (blank = auto)</label>
                      <input type="text" value={createForm.employee_id} onChange={(e) => setCreateForm({ ...createForm, employee_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Qualification</label>
                      <input type="text" value={createForm.qualification} onChange={(e) => setCreateForm({ ...createForm, qualification: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Designation</label>
                      <input type="text" value={createForm.designation} onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                    </div>
                    <div className="sm:col-span-2 pt-2 border-t border-[#F1F5F9]">
                      {renderTeacherClassSubjectBuilder(createForm.class_subject_assignments, false)}
                    </div>
                  </>
                )}

                {createRole === 'STUDENT' && (
                  <>
                    <div>
                      <label className="block font-bold mb-1">Parent Phone Number *</label>
                      <input
                        required
                        type="tel"
                        placeholder="10-digit parent mobile (for linking)"
                        value={createForm.parent_phone}
                        onChange={(e) => setCreateForm({ ...createForm, parent_phone: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Admission Number (blank = auto)</label>
                      <input type="text" value={createForm.admission_number} onChange={(e) => setCreateForm({ ...createForm, admission_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Date of Birth *</label>
                      <input required type="date" value={createForm.date_of_birth} onChange={(e) => setCreateForm({ ...createForm, date_of_birth: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Gender</label>
                      <select value={createForm.gender} onChange={(e) => setCreateForm({ ...createForm, gender: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white">
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Class *</label>
                      <select
                        required
                        value={createForm.class_name}
                        onChange={(e) => {
                          const nextClass = e.target.value;
                          const nextSections = getSectionsForClass(nextClass);
                          setCreateForm({
                            ...createForm,
                            class_name: nextClass,
                            section_name: nextSections[0] || 'A',
                          });
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                      >
                        {allClassOptions.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Section *</label>
                      <select
                        required
                        value={createForm.section_name}
                        onChange={(e) => setCreateForm({ ...createForm, section_name: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                      >
                        {getSectionsForClass(createForm.class_name).map((sec) => (
                          <option key={sec} value={sec}>Section {sec}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {createRole === 'PARENT' && (
                  <>
                    <div>
                      <label className="block font-bold mb-1">Occupation</label>
                      <input type="text" value={createForm.occupation} onChange={(e) => setCreateForm({ ...createForm, occupation: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Relationship</label>
                      <select value={createForm.relationship} onChange={(e) => setCreateForm({ ...createForm, relationship: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white">
                        <option value="FATHER">Father</option>
                        <option value="MOTHER">Mother</option>
                        <option value="GUARDIAN">Guardian</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-bold mb-1">
                        Select Student(s) to Link * (Parent phone must match student&apos;s stored Parent Phone)
                      </label>
                      <select
                        required
                        multiple
                        value={createForm.student_ids}
                        onChange={(e) => setCreateForm({ ...createForm, student_ids: Array.from(e.target.selectedOptions, (o) => o.value) })}
                        className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white h-32"
                      >
                        {catalog.students.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.admission_number} — {st.full_name} ({st.class_section}) {st.parent_phone ? `[Parent Ph: ${st.parent_phone}]` : '[No Parent Ph]'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div className="sm:col-span-2 pt-2 border-t border-[#F1F5F9]">
                  <label className="flex items-center gap-2 font-bold mb-2">
                    <input
                      type="checkbox"
                      checked={createForm.generate_temp_password}
                      onChange={(e) => setCreateForm({ ...createForm, generate_temp_password: e.target.checked })}
                    />
                    Generate a secure temporary password automatically
                  </label>
                  {!createForm.generate_temp_password && (
                    <input
                      required
                      type="password"
                      placeholder="Enter initial password (min 8 chars)"
                      value={createForm.initial_password}
                      onChange={(e) => setCreateForm({ ...createForm, initial_password: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                    />
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button type="button" variant="outline" size="sm" onClick={() => setCreateRole(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Creating...' : `Create ${createRole}`}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Details Modal */}
      {detailTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <h3 className="text-base font-extrabold text-[#17365D]">Account Details</h3>
              <button onClick={() => setDetailTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="py-4 space-y-2">
              <div><strong>Full Name:</strong> {detailTarget.full_name}</div>
              <div><strong>Username:</strong> @{detailTarget.username}</div>
              <div><strong>Role:</strong> {detailTarget.role}</div>
              <div><strong>Email:</strong> {detailTarget.email || '—'}</div>
              <div><strong>Phone:</strong> {detailTarget.phone_number || '—'}</div>
              {detailTarget.role === 'STUDENT' && (
                <>
                  <div><strong>Class & Section:</strong> {detailTarget.profile_summary?.class_section}</div>
                  <div><strong>Parent Phone:</strong> {detailTarget.profile_summary?.parent_phone || '—'}</div>
                </>
              )}
              {detailTarget.role === 'TEACHER' && detailTarget.profile_summary?.assignments?.length > 0 && (
                <div>
                  <strong>Class & Subject Assignments:</strong>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {detailTarget.profile_summary.assignments.map((a) => (
                      <li key={a.id}>{a.section}: {a.subject}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div><strong>Account Status:</strong> {detailTarget.is_active ? 'Active' : 'Inactive'}</div>
              <div><strong>Must Change Password:</strong> {detailTarget.must_change_password ? 'Yes (Pending)' : 'No'}</div>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setDetailTarget(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <h3 className="text-base font-extrabold text-[#17365D]">Edit @{editTarget.username}</h3>
              <button onClick={() => setEditTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleEditSubmit} className="space-y-3 pt-4">
              <div><label className="block font-bold mb-1">First Name</label><input type="text" value={editForm.first_name} onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" /></div>
              <div><label className="block font-bold mb-1">Last Name</label><input type="text" value={editForm.last_name} onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" /></div>
              <div><label className="block font-bold mb-1">Email</label><input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" /></div>
              <div><label className="block font-bold mb-1">Phone</label><input type="text" value={editForm.phone_number} onChange={(e) => setEditForm({ ...editForm, phone_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" /></div>
              <div className="flex justify-end gap-2 pt-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditTarget(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>Save</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <h3 className="text-base font-extrabold text-[#17365D]">Reset Password for @{resetTarget.username}</h3>
              <button onClick={() => setResetTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleResetPasswordSubmit} className="space-y-4 pt-4">
              <p className="text-[#64748B]">Resetting the password revokes active sessions and requires the user to set a new password on next login.</p>
              <label className="flex items-center gap-2 font-bold">
                <input type="checkbox" checked={resetForm.generate_temp_password} onChange={(e) => setResetForm({ ...resetForm, generate_temp_password: e.target.checked })} />
                Generate secure temporary password
              </label>
              {!resetForm.generate_temp_password && (
                <input required type="password" placeholder="Enter new temporary password" value={resetForm.new_password} onChange={(e) => setResetForm({ ...resetForm, new_password: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
              )}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setResetTarget(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>Confirm Reset</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Teacher Classes & Subjects Modal */}
      {assignTeacherTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] mb-4">
              <h3 className="text-base font-extrabold text-[#17365D]">
                Assign Classes & Subjects to {assignTeacherTarget.full_name}
              </h3>
              <button onClick={() => setAssignTeacherTarget(null)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleAssignTeacherSubmit} className="space-y-4">
              {renderTeacherClassSubjectBuilder(teacherAssignList, true)}
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button type="button" variant="outline" size="sm" onClick={() => setAssignTeacherTarget(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Assignments'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Student Class Modal */}
      {assignStudentTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl text-xs">
            <h3 className="text-base font-extrabold text-[#17365D] mb-3">Assign Class & Section to {assignStudentTarget.full_name}</h3>
            <form onSubmit={handleAssignStudentSubmit} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">Class *</label>
                <select
                  required
                  value={studentAssignForm.class_name}
                  onChange={(e) => {
                    const cls = e.target.value;
                    const secs = getSectionsForClass(cls);
                    setStudentAssignForm({ ...studentAssignForm, class_name: cls, section_name: secs[0] || 'A' });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                >
                  {allClassOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Section *</label>
                <select
                  required
                  value={studentAssignForm.section_name}
                  onChange={(e) => setStudentAssignForm({ ...studentAssignForm, section_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
                >
                  {getSectionsForClass(studentAssignForm.class_name).map((sec) => (
                    <option key={sec} value={sec}>Section {sec}</option>
                  ))}
                </select>
              </div>
              <input type="text" placeholder="Roll Number (optional)" value={studentAssignForm.roll_number} onChange={(e) => setStudentAssignForm({ ...studentAssignForm, roll_number: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]" />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setAssignStudentTarget(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>Assign</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Parent-Children Modal */}
      {linkParentTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl text-xs">
            <h3 className="text-base font-extrabold text-[#17365D] mb-3">Link Children to {linkParentTarget.full_name}</h3>
            <form onSubmit={handleLinkChildrenSubmit} className="space-y-3">
              <select value={linkForm.relationship} onChange={(e) => setLinkForm({ ...linkForm, relationship: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white">
                <option value="FATHER">Father</option>
                <option value="MOTHER">Mother</option>
                <option value="GUARDIAN">Guardian</option>
                <option value="OTHER">Other</option>
              </select>
              <select
                required
                multiple
                value={linkForm.student_ids}
                onChange={(e) => setLinkForm({ ...linkForm, student_ids: Array.from(e.target.selectedOptions, (o) => o.value) })}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white h-32"
              >
                {catalog.students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.admission_number} — {st.full_name} ({st.class_section}) {st.parent_phone ? `[Parent Ph: ${st.parent_phone}]` : ''}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setLinkParentTarget(null)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>Link Students</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
