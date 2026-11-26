import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Building2,
  Filter,
  Edit2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Clock,
  SunMedium,
  CalendarOff,
  XCircle,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import Pagination from '../../components/common/Pagination';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import { attendanceService } from '../../services/attendanceService';
import { academicService } from '../../services/academicService';
import { ATTENDANCE_STATUS_CONFIG } from '../../components/attendance/AttendanceStatusButton';
import { useAuth } from '../../context/AuthContext';

export default function AttendanceHistory() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedDate, setSelectedDate] = useState('');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  // Edit / Correction Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [activeRecord, setActiveRecord] = useState(null);
  const [editStatus, setEditStatus] = useState('PRESENT');
  const [editRemarks, setEditRemarks] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    const fetchSections = async () => {
      try {
        const res = await academicService.getSections({ page_size: 100 });
        setSections(res.results || res);
      } catch (err) {
        console.error(err);
      }
    };
    fetchSections();
  }, []);

  const fetchRecords = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchQuery || undefined,
        section_id: selectedSection || undefined,
        status: selectedStatus || undefined,
        date: selectedDate || undefined,
        page: currentPage,
      };
      const response = await attendanceService.getAll(params);
      if (response.results) {
        setRecords(response.results);
        setTotalCount(response.count);
      } else {
        setRecords(response);
        setTotalCount(response.length);
      }
    } catch (err) {
      showToast('Failed to retrieve attendance logs.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [searchQuery, selectedSection, selectedStatus, selectedDate, currentPage]);

  const handleOpenEdit = (rec) => {
    setActiveRecord(rec);
    setEditStatus(rec.status);
    setEditRemarks(rec.remarks || '');
    setIsEditModalOpen(true);
  };

  const handleConfirmEdit = async () => {
    if (!activeRecord) return;
    setActionLoading(true);
    try {
      await attendanceService.update(activeRecord.id, {
        status: editStatus,
        remarks: editRemarks,
      });
      showToast('Attendance record corrected and audited successfully.');
      setIsEditModalOpen(false);
      fetchRecords();
    } catch (err) {
      showToast('Failed to update attendance status.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const isPrincipal = user?.role === 'PRINCIPAL';

  const columns = [
    {
      key: 'date',
      label: 'Date (DD-MM-YYYY)',
      render: (val) => {
        if (!val) return '—';
        const [yyyy, mm, dd] = val.split('-');
        return (
          <span className="font-semibold text-xs text-[#1E293B]">
            {dd ? `${dd}-${mm}-${yyyy}` : val}
          </span>
        );
      },
    },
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
      key: 'class_section_name',
      label: 'Class & Section',
      render: (val) => (
        <span className="text-xs font-medium text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded">
          {val}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => {
        const config = ATTENDANCE_STATUS_CONFIG[val] || ATTENDANCE_STATUS_CONFIG.PRESENT;
        const Icon = config.icon;
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${config.bgBadge}`}
          >
            <Icon className="w-3 h-3" />
            {config.label}
          </span>
        );
      },
    },
    {
      key: 'marked_by_name',
      label: 'Marked By',
      render: (val) => (
        <span className="text-xs text-[#64748B]">{val || 'Administration'}</span>
      ),
    },
    {
      key: 'remarks',
      label: 'Remarks',
      render: (val) => (
        <span className="text-xs text-[#64748B] italic max-w-xs truncate block">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      cellClassName: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => handleOpenEdit(row)}
            className="p-1.5 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F1F5F9] rounded-lg transition-colors"
            title="Correct Status"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="Attendance Records & Audit History"
        subtitle="Searchable attendance logs, historic student check-ins, and authorized corrections."
        breadcrumbs={[
          { label: isPrincipal ? 'Principal' : 'Teacher', path: isPrincipal ? '/principal/dashboard' : '/teacher/dashboard' },
          { label: 'Attendance', path: isPrincipal ? '/principal/attendance' : '/teacher/attendance' },
          { label: 'History' },
        ]}
        badge="Audit Log"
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

      {/* Filters Bar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search by student name or admission no..."
            />
          </div>
          <div>
            <FilterDropdown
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
              value={selectedStatus}
              onChange={setSelectedStatus}
              options={[
                { value: 'PRESENT', label: 'Present' },
                { value: 'ABSENT', label: 'Absent' },
                { value: 'LATE', label: 'Late' },
                { value: 'HALF_DAY', label: 'Half Day' },
                { value: 'LEAVE', label: 'Leave' },
              ]}
              placeholder="All Statuses"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="text-xs text-[#DC2626] hover:underline whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Main Table */}
      <DataTable
        columns={columns}
        data={records}
        loading={loading}
        emptyTitle="No Attendance Records Found"
        emptyMessage="Try adjusting your date range, keyword or section filters."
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

      {/* Status Correction Modal Dialog */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#17365D]">Correct Attendance Record</h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-[#94A3B8] hover:text-[#1E293B] p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3 bg-[#F8FAFC] rounded-xl text-xs space-y-1">
                <div>
                  <span className="text-[#64748B]">Student:</span>{' '}
                  <span className="font-bold text-[#1E293B]">{activeRecord?.student_name}</span> (
                  {activeRecord?.admission_number})
                </div>
                <div>
                  <span className="text-[#64748B]">Date:</span>{' '}
                  <span className="font-bold text-[#1E293B]">{activeRecord?.date}</span>
                </div>
                <div>
                  <span className="text-[#64748B]">Class Section:</span>{' '}
                  <span className="font-bold text-[#1E293B]">{activeRecord?.class_section_name}</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  New Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                >
                  <option value="PRESENT">Present</option>
                  <option value="ABSENT">Absent</option>
                  <option value="LATE">Late</option>
                  <option value="HALF_DAY">Half Day</option>
                  <option value="LEAVE">Leave</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#1E293B] block mb-1.5">
                  Audit Remarks / Reason for Correction
                </label>
                <textarea
                  rows={2}
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                  placeholder="e.g. Verified doctor prescription submitted by guardian."
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  type="button"
                  onClick={handleConfirmEdit}
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Saving...' : 'Save Correction'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
