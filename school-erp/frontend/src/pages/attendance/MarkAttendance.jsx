import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CheckCheck,
  Save,
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import BulkAttendanceToolbar from '../../components/attendance/BulkAttendanceToolbar';
import AttendanceTable from '../../components/attendance/AttendanceTable';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import { academicService, studentService } from '../../services/academicService';
import { attendanceService } from '../../services/attendanceService';
import { useAuth } from '../../context/AuthContext';

export default function MarkAttendance() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [sections, setSections] = useState([]);
  const [selectedSection, setSelectedSection] = useState(searchParams.get('section_id') || '');
  const [attendanceDate, setAttendanceDate] = useState(
    searchParams.get('date') || new Date().toISOString().split('T')[0]
  );

  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({}); // student_id -> { status, remarks }
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Load authorized sections
  useEffect(() => {
    const fetchSections = async () => {
      try {
        const res = await academicService.getSections({ page_size: 100 });
        const list = res.results || res;
        setSections(list);
        if (!selectedSection && list.length > 0) {
          setSelectedSection(String(list[0].id));
        }
      } catch (err) {
        console.error('Failed to load class sections', err);
      }
    };
    fetchSections();
  }, []);

  // Fetch students and existing attendance for selected section & date
  useEffect(() => {
    if (!selectedSection) return;

    const loadRoster = async () => {
      setLoading(true);
      try {
        // 1. Fetch students in section
        const stuRes = await studentService.getAll({
          section: selectedSection,
          status: 'ACTIVE',
          page_size: 100,
        });
        const stuList = stuRes.results || stuRes;
        setStudents(stuList);

        // 2. Fetch any already marked attendance for this date & section
        const attRes = await attendanceService.getAll({
          section: selectedSection,
          date: attendanceDate,
          page_size: 100,
        });
        const existingAtt = attRes.results || attRes;

        // Build attendance map with existing status or default to PRESENT
        const initialMap = {};
        stuList.forEach((s) => {
          const matched = existingAtt.find((a) => a.student === s.id);
          initialMap[s.id] = {
            status: matched ? matched.status : 'PRESENT',
            remarks: matched ? matched.remarks || '' : '',
          };
        });
        setAttendanceMap(initialMap);
      } catch (err) {
        showToast('Failed to load student roster for attendance.', 'error');
      } finally {
        setLoading(false);
      }
    };

    loadRoster();
  }, [selectedSection, attendanceDate]);

  // Handlers for status & remarks changes
  const handleStatusChange = (studentId, newStatus) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status: newStatus,
      },
    }));
  };

  const handleRemarksChange = (studentId, newRemarks) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        remarks: newRemarks,
      },
    }));
  };

  // Mark all students present
  const handleMarkAllPresent = () => {
    setAttendanceMap((prev) => {
      const nextMap = { ...prev };
      students.forEach((s) => {
        nextMap[s.id] = {
          ...nextMap[s.id],
          status: 'PRESENT',
        };
      });
      return nextMap;
    });
    showToast('All students marked Present.');
  };

  // Submit attendance
  const handleConfirmSubmit = async () => {
    setSubmitting(true);
    try {
      const records = students.map((s) => ({
        student_id: s.id,
        status: attendanceMap[s.id]?.status || 'PRESENT',
        remarks: attendanceMap[s.id]?.remarks || '',
      }));

      const payload = {
        section_id: Number(selectedSection),
        date: attendanceDate,
        records,
      };

      await attendanceService.bulkMark(payload);
      showToast('Attendance recorded and confirmed in database successfully.');
      setIsConfirmModalOpen(false);
    } catch (err) {
      showToast('Failed to submit attendance. Check class permissions.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Statistics calculation
  const stats = useMemo(() => {
    let p = 0, a = 0, l = 0, hd = 0, lv = 0;
    Object.values(attendanceMap).forEach((r) => {
      if (r.status === 'PRESENT') p++;
      else if (r.status === 'ABSENT') a++;
      else if (r.status === 'LATE') l++;
      else if (r.status === 'HALF_DAY') hd++;
      else if (r.status === 'LEAVE') lv++;
    });
    return { present: p, absent: a, late: l, halfDay: hd, leave: lv, total: students.length };
  }, [attendanceMap, students]);

  const isPrincipal = user?.role === 'PRINCIPAL';

  return (
    <DashboardLayout>
      <PageHeader
        title="Mark Class Attendance"
        subtitle="Record daily attendance statuses, late arrivals, and excused leaves for student cohorts."
        breadcrumbs={[
          { label: isPrincipal ? 'Principal' : 'Teacher', path: isPrincipal ? '/principal/dashboard' : '/teacher/dashboard' },
          { label: 'Attendance', path: isPrincipal ? '/principal/attendance' : '/teacher/attendance' },
          { label: 'Mark Attendance' },
        ]}
        badge="Classroom Register"
        action={
          <Button
            variant="secondary"
            size="md"
            icon={ArrowLeft}
            onClick={() => navigate(isPrincipal ? '/principal/attendance' : '/teacher/dashboard')}
          >
            Back to Dashboard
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

      {/* Bulk Attendance Toolbar */}
      <BulkAttendanceToolbar
        sections={sections}
        selectedSection={selectedSection}
        onSectionChange={setSelectedSection}
        attendanceDate={attendanceDate}
        onDateChange={setAttendanceDate}
        onMarkAllPresent={handleMarkAllPresent}
        onSubmit={() => setIsConfirmModalOpen(true)}
        loading={submitting}
        stats={stats}
      />

      {/* Main Table */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading student roster..." />
        </div>
      ) : (
        <AttendanceTable
          students={students}
          attendanceMap={attendanceMap}
          onStatusChange={handleStatusChange}
          onRemarksChange={handleRemarksChange}
          disabled={submitting}
        />
      )}

      {/* Confirmation Dialog before submission */}
      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmSubmit}
        variant="info"
        title="Confirm Attendance Submission"
        message={`You are submitting attendance for ${students.length} students on ${attendanceDate}. Breakdown: ${stats.present} Present, ${stats.absent} Absent, ${stats.late} Late, ${stats.halfDay} Half Day, ${stats.leave} Leave. Parents of absent and late students will be notified.`}
        confirmText="Confirm & Save"
        loading={submitting}
      />
    </DashboardLayout>
  );
}
