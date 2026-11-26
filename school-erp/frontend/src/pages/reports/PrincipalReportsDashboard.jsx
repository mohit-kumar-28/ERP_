import React, { useState, useEffect } from 'react';
import {
  FileBarChart2,
  Users,
  CalendarCheck,
  CreditCard,
  Award,
  BookMarked,
  Bus,
  ShieldCheck,
  Download,
  Search,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import EmptyState from '../../components/dashboard/EmptyState';
import { reportService } from '../../services/reportService';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function PrincipalReportsDashboard({ initialTab = 'overview' }) {
  const { user } = useAuth();
  const isPrincipal = user?.role === 'PRINCIPAL';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Shared filter options
  const [academicYears, setAcademicYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);

  // Active Filters
  const [filters, setFilters] = useState({
    academic_year: '',
    class_id: '',
    section_id: '',
    start_date: '',
    end_date: '',
    category: '',
    status: '',
    search: '',
    module: '',
    page: 1,
  });

  // Report Data
  const [studentData, setStudentData] = useState(null);
  const [attendanceData, setAttendanceData] = useState(null);
  const [feeData, setFeeData] = useState(null);
  const [examData, setExamData] = useState(null);
  const [homeworkData, setHomeworkData] = useState(null);
  const [transportData, setTransportData] = useState(null);
  const [auditData, setAuditData] = useState(null);
  const [selectedAudit, setSelectedAudit] = useState(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    Promise.all([
      api.get('/academics/years/').catch(() => ({ data: [] })),
      api.get('/academics/classes/').catch(() => ({ data: [] })),
      api.get('/academics/sections/').catch(() => ({ data: [] })),
    ]).then(([ayRes, clsRes, secRes]) => {
      setAcademicYears(ayRes.data?.results || ayRes.data || []);
      setClasses(clsRes.data?.results || clsRes.data || []);
      setSections(secRes.data?.results || secRes.data || []);
    });
  }, []);

  const cleanParams = (extra = {}) => {
    const out = {};
    const merged = { ...filters, ...extra };
    Object.entries(merged).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) out[k] = v;
    });
    return out;
  };

  const loadTabData = async () => {
    setLoading(true);
    setError('');
    try {
      const p = cleanParams();
      if (activeTab === 'overview') {
        const calls = [
          reportService.getStudentSummary(p),
          reportService.getAttendanceSummary(p),
          reportService.getExaminationSummary(p),
          reportService.getHomeworkSummary(p),
          ...(isPrincipal ? [reportService.getFeeSummary(p), reportService.getTransportSummary(p)] : []),
        ];
        const [st, att, ex, hw, fee, tr] = await Promise.all(calls);
        setStudentData(st);
        setAttendanceData(att);
        setExamData(ex);
        setHomeworkData(hw);
        if (isPrincipal) {
          setFeeData(fee);
          setTransportData(tr);
        }
      } else if (activeTab === 'students') {
        setStudentData(await reportService.getStudentSummary(p));
      } else if (activeTab === 'attendance') {
        setAttendanceData(await reportService.getAttendanceSummary(p));
      } else if (activeTab === 'fees' && isPrincipal) {
        setFeeData(await reportService.getFeeSummary(p));
      } else if (activeTab === 'examinations') {
        setExamData(await reportService.getExaminationSummary(p));
      } else if (activeTab === 'homework') {
        setHomeworkData(await reportService.getHomeworkSummary(p));
      } else if (activeTab === 'transport' && isPrincipal) {
        setTransportData(await reportService.getTransportSummary(p));
      } else if (activeTab === 'audit' && isPrincipal) {
        setAuditData(await reportService.getAuditLogs(p));
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load report data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTabData();
  }, [activeTab, filters.academic_year, filters.class_id, filters.section_id, filters.page]);

  const handleExport = async (type) => {
    try {
      await reportService.exportCsv(type, cleanParams());
    } catch (err) {
      setError(err.response?.data?.detail || 'CSV export failed.');
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: FileBarChart2 },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    ...(isPrincipal ? [{ id: 'fees', label: 'Fees', icon: CreditCard }] : []),
    { id: 'examinations', label: 'Examinations', icon: Award },
    { id: 'homework', label: 'Homework', icon: BookMarked },
    ...(isPrincipal ? [{ id: 'transport', label: 'Transport', icon: Bus }] : []),
    ...(isPrincipal ? [{ id: 'audit', label: 'Audit Logs', icon: ShieldCheck }] : []),
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title={activeTab === 'audit' ? 'System Audit Log Viewer' : 'Institutional Reports & Analytics'}
        subtitle={
          activeTab === 'audit'
            ? 'Read-only security and operational audit trail across all ERP modules.'
            : 'Real-time PostgreSQL analytics, compliance reports, and streaming CSV exports.'
        }
        breadcrumbs={[{ label: user?.role || 'PRINCIPAL' }, { label: activeTab === 'audit' ? 'Audit Logs' : 'Reports' }]}
        actions={
          activeTab !== 'overview' && activeTab !== 'audit' && (
            <Button variant="primary" size="sm" onClick={() => handleExport(activeTab)}>
              <Download className="w-4 h-4 mr-1.5" /> Export CSV
            </Button>
          )
        }
      />

      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</span>
          <button onClick={() => setError('')} className="font-bold">Dismiss</button>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-2 mb-6">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setFilters((f) => ({ ...f, page: 1 }));
                setActiveTab(t.id);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                active ? 'bg-[#17365D] text-white shadow-sm' : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#17365D]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* Filters Bar */}
      <Card className="p-4 border border-[#E2E8F0] mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          {activeTab !== 'audit' ? (
            <>
              <select
                value={filters.academic_year}
                onChange={(e) => setFilters({ ...filters, academic_year: e.target.value, page: 1 })}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
              >
                <option value="">All Academic Years</option>
                {academicYears.map((ay) => (
                  <option key={ay.id} value={ay.id}>{ay.name}</option>
                ))}
              </select>

              <select
                value={filters.class_id}
                onChange={(e) => setFilters({ ...filters, class_id: e.target.value, page: 1 })}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
              >
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <select
                value={filters.section_id}
                onChange={(e) => setFilters({ ...filters, section_id: e.target.value, page: 1 })}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white"
              >
                <option value="">All Sections</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.academic_class_name ? `${s.academic_class_name} - ${s.name}` : s.name}</option>
                ))}
              </select>
            </>
          ) : (
            <>
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search action or description..."
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0]"
                />
              </div>
              <input
                type="text"
                placeholder="Filter module (e.g. Event, Student)..."
                value={filters.module}
                onChange={(e) => setFilters({ ...filters, module: e.target.value })}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0]"
              />
            </>
          )}

          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
            className="px-3 py-2 rounded-xl border border-[#E2E8F0]"
            title="Start Date"
          />
          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
            className="px-3 py-2 rounded-xl border border-[#E2E8F0]"
            title="End Date"
          />
          <Button variant="primary" size="sm" onClick={loadTabData}>
            Apply Filters
          </Button>
        </div>
      </Card>

      {loading ? (
        <LoadingState message="Aggregating report records..." />
      ) : (
        <>
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <StatCard
                title="Total Students"
                value={studentData?.total_students ?? 0}
                subtitle={`${studentData?.active_students ?? 0} Active • ${studentData?.inactive_students ?? 0} Inactive`}
                icon={Users}
                iconColor="text-[#17365D]"
                iconBg="bg-[#17365D]/10"
              />
              <StatCard
                title="Overall Attendance"
                value={`${attendanceData?.overall?.attendance_percentage ?? 0}%`}
                subtitle={`${attendanceData?.overall?.attended ?? 0} / ${attendanceData?.overall?.total_records ?? 0} records`}
                icon={CalendarCheck}
                iconColor="text-[#16A34A]"
                iconBg="bg-[#16A34A]/10"
              />
              {isPrincipal && (
                <StatCard
                  title="Fee Collection"
                  value={`₹${Number(feeData?.total_collected || 0).toLocaleString('en-IN')}`}
                  subtitle={`Outstanding: ₹${Number(feeData?.total_outstanding || 0).toLocaleString('en-IN')} (${feeData?.collection_percentage ?? 0}%)`}
                  icon={CreditCard}
                  iconColor="text-[#245A81]"
                  iconBg="bg-[#245A81]/10"
                />
              )}
              <StatCard
                title="Exam Pass Rate"
                value={`${examData?.pass_percentage ?? 0}%`}
                subtitle={`${examData?.passed_count ?? 0} Passed • ${examData?.failed_count ?? 0} Failed`}
                icon={Award}
                iconColor="text-[#3B82F6]"
                iconBg="bg-[#3B82F6]/10"
              />
              <StatCard
                title="Homework Assigned"
                value={homeworkData?.total_homework_assigned ?? 0}
                subtitle={`${homeworkData?.submission_count ?? 0} Submissions • ${homeworkData?.reviewed_submissions ?? 0} Reviewed`}
                icon={BookMarked}
                iconColor="text-[#F59E0B]"
                iconBg="bg-[#F59E0B]/10"
              />
              {isPrincipal && (
                <StatCard
                  title="Transport Riders"
                  value={transportData?.total_students_using_transport ?? 0}
                  subtitle={`${transportData?.active_vehicles ?? 0} Vehicles • ${transportData?.active_routes ?? 0} Routes`}
                  icon={Bus}
                  iconColor="text-[#17365D]"
                  iconBg="bg-[#17365D]/10"
                />
              )}
            </div>
          )}

          {/* STUDENT REPORTS */}
          {activeTab === 'students' && studentData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard title="Total Students" value={studentData.total_students} icon={Users} iconColor="text-[#17365D]" iconBg="bg-[#17365D]/10" />
                <StatCard title="Active Students" value={studentData.active_students} icon={Users} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
                <StatCard title="Inactive / Other" value={studentData.inactive_students} icon={Users} iconColor="text-[#64748B]" iconBg="bg-slate-100" />
              </div>

              <Card className="p-5 border border-[#E2E8F0] overflow-x-auto">
                <h3 className="text-sm font-bold text-[#17365D] mb-3">Student Directory Report</h3>
                {studentData.results?.length === 0 ? (
                  <EmptyState title="No Student Records" message="No students match the selected filters." icon={Users} />
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="py-2.5 px-3">Admission No</th>
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3">Class & Section</th>
                        <th className="py-2.5 px-3">Gender</th>
                        <th className="py-2.5 px-3">Admission Date</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {studentData.results.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 px-3 font-bold text-[#17365D]">{s.admission_number}</td>
                          <td className="py-2.5 px-3">{s.full_name}</td>
                          <td className="py-2.5 px-3">{s.class_name} - {s.section_name}</td>
                          <td className="py-2.5 px-3">{s.gender}</td>
                          <td className="py-2.5 px-3">{s.admission_date || '—'}</td>
                          <td className="py-2.5 px-3 font-semibold">{s.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </div>
          )}

          {/* ATTENDANCE REPORTS */}
          {activeTab === 'attendance' && attendanceData && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <StatCard title="Attendance %" value={`${attendanceData.overall.attendance_percentage}%`} icon={CalendarCheck} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
                <StatCard title="Present" value={attendanceData.overall.present} icon={CalendarCheck} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
                <StatCard title="Late" value={attendanceData.overall.late} icon={CalendarCheck} iconColor="text-[#F59E0B]" iconBg="bg-[#F59E0B]/10" />
                <StatCard title="Half Day" value={attendanceData.overall.half_day} icon={CalendarCheck} iconColor="text-[#3B82F6]" iconBg="bg-[#3B82F6]/10" />
                <StatCard title="Absent" value={attendanceData.overall.absent} icon={CalendarCheck} iconColor="text-[#DC2626]" iconBg="bg-[#DC2626]/10" />
                <StatCard title="Leave" value={attendanceData.overall.leave} icon={CalendarCheck} iconColor="text-[#64748B]" iconBg="bg-slate-100" />
              </div>

              <Card className="p-5 border border-[#E2E8F0] overflow-x-auto">
                <h3 className="text-sm font-bold text-[#17365D] mb-3">Student-Wise Attendance Summary</h3>
                {attendanceData.results?.length === 0 ? (
                  <EmptyState title="No Attendance Records" message="No attendance records found for the selected filters." icon={CalendarCheck} />
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="py-2.5 px-3">Admission No</th>
                        <th className="py-2.5 px-3">Student</th>
                        <th className="py-2.5 px-3">Class</th>
                        <th className="py-2.5 px-3">Present</th>
                        <th className="py-2.5 px-3">Late</th>
                        <th className="py-2.5 px-3">Half Day</th>
                        <th className="py-2.5 px-3">Absent</th>
                        <th className="py-2.5 px-3">Leave</th>
                        <th className="py-2.5 px-3">Attendance %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {attendanceData.results.map((r) => (
                        <tr key={r.student_id}>
                          <td className="py-2.5 px-3 font-bold text-[#17365D]">{r.admission_number}</td>
                          <td className="py-2.5 px-3">{r.full_name}</td>
                          <td className="py-2.5 px-3">{r.class_section}</td>
                          <td className="py-2.5 px-3">{r.present}</td>
                          <td className="py-2.5 px-3">{r.late}</td>
                          <td className="py-2.5 px-3">{r.half_day}</td>
                          <td className="py-2.5 px-3 text-red-600">{r.absent}</td>
                          <td className="py-2.5 px-3">{r.leave}</td>
                          <td className="py-2.5 px-3 font-bold text-[#16A34A]">{r.attendance_percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </div>
          )}

          {/* FEE REPORTS */}
          {activeTab === 'fees' && feeData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard title="Total Invoiced" value={`₹${Number(feeData.total_invoiced).toLocaleString('en-IN')}`} icon={CreditCard} iconColor="text-[#17365D]" iconBg="bg-[#17365D]/10" />
                <StatCard title="Total Collected" value={`₹${Number(feeData.total_collected).toLocaleString('en-IN')}`} icon={CreditCard} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
                <StatCard title="Outstanding Balance" value={`₹${Number(feeData.total_outstanding).toLocaleString('en-IN')}`} icon={CreditCard} iconColor="text-[#DC2626]" iconBg="bg-[#DC2626]/10" />
                <StatCard title="Collection Rate" value={`${feeData.collection_percentage}%`} subtitle={`Paid: ${feeData.status_counts?.paid || 0} • Partial: ${feeData.status_counts?.partial || 0} • Unpaid: ${feeData.status_counts?.unpaid || 0}`} icon={CreditCard} iconColor="text-[#245A81]" iconBg="bg-[#245A81]/10" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-5 border border-[#E2E8F0]">
                  <h3 className="text-sm font-bold text-[#17365D] mb-3">Class-Wise Collection</h3>
                  {feeData.class_wise?.length === 0 ? (
                    <EmptyState title="No Fee Records" message="No invoices found." icon={CreditCard} />
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                        <tr><th className="py-2 px-3">Class</th><th className="py-2 px-3">Invoiced</th><th className="py-2 px-3">Collected</th><th className="py-2 px-3">Outstanding</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {feeData.class_wise.map((c, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 font-semibold">{c.fee_structure__academic_class__name || 'N/A'}</td>
                            <td className="py-2 px-3">₹{Number(c.invoiced).toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 text-emerald-700 font-semibold">₹{Number(c.collected).toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 text-red-600">₹{Number(c.outstanding).toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>

                <Card className="p-5 border border-[#E2E8F0]">
                  <h3 className="text-sm font-bold text-[#17365D] mb-3">Category-Wise Collection</h3>
                  {feeData.category_wise?.length === 0 ? (
                    <EmptyState title="No Fee Categories" message="No invoices found." icon={CreditCard} />
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                        <tr><th className="py-2 px-3">Category</th><th className="py-2 px-3">Invoiced</th><th className="py-2 px-3">Collected</th><th className="py-2 px-3">Outstanding</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {feeData.category_wise.map((c, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 font-semibold">{c.fee_structure__category}</td>
                            <td className="py-2 px-3">₹{Number(c.invoiced).toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 text-emerald-700 font-semibold">₹{Number(c.collected).toLocaleString('en-IN')}</td>
                            <td className="py-2 px-3 text-red-600">₹{Number(c.outstanding).toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>
              </div>
            </div>
          )}

          {/* EXAMINATION REPORTS */}
          {activeTab === 'examinations' && examData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <StatCard title="Total Marks Entries" value={examData.total_records} icon={Award} iconColor="text-[#17365D]" iconBg="bg-[#17365D]/10" />
                <StatCard title="Passed" value={examData.passed_count} icon={Award} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
                <StatCard title="Failed" value={examData.failed_count} icon={Award} iconColor="text-[#DC2626]" iconBg="bg-[#DC2626]/10" />
                <StatCard title="Pass Percentage" value={`${examData.pass_percentage}%`} icon={Award} iconColor="text-[#3B82F6]" iconBg="bg-[#3B82F6]/10" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-5 border border-[#E2E8F0]">
                  <h3 className="text-sm font-bold text-[#17365D] mb-3">Exam-Wise Results</h3>
                  {examData.exam_wise?.length === 0 ? (
                    <EmptyState title="No Examination Data" message="No marks recorded for the selected filters." icon={Award} />
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                        <tr><th className="py-2 px-3">Exam</th><th className="py-2 px-3">Entries</th><th className="py-2 px-3">Pass %</th><th className="py-2 px-3">Avg %</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {examData.exam_wise.map((e) => (
                          <tr key={e.exam_id}>
                            <td className="py-2 px-3 font-semibold">{e.exam_name}</td>
                            <td className="py-2 px-3">{e.total_entries}</td>
                            <td className="py-2 px-3 text-emerald-700 font-bold">{e.pass_percentage}%</td>
                            <td className="py-2 px-3">{e.average_percentage}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>

                <Card className="p-5 border border-[#E2E8F0]">
                  <h3 className="text-sm font-bold text-[#17365D] mb-3">Subject-Wise Average</h3>
                  {examData.subject_wise?.length === 0 ? (
                    <EmptyState title="No Subject Data" message="No subject marks available." icon={Award} />
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                        <tr><th className="py-2 px-3">Subject</th><th className="py-2 px-3">Avg Marks</th><th className="py-2 px-3">Avg %</th><th className="py-2 px-3">Pass %</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {examData.subject_wise.map((s, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 font-semibold">{s.subject_name}</td>
                            <td className="py-2 px-3">{s.average_marks}</td>
                            <td className="py-2 px-3">{s.average_percentage}%</td>
                            <td className="py-2 px-3 text-emerald-700 font-bold">{s.pass_percentage}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Card>
              </div>
            </div>
          )}

          {/* HOMEWORK REPORTS */}
          {activeTab === 'homework' && homeworkData && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <StatCard title="Assigned" value={homeworkData.total_homework_assigned} icon={BookMarked} iconColor="text-[#17365D]" iconBg="bg-[#17365D]/10" />
                <StatCard title="Submissions" value={homeworkData.submission_count} icon={BookMarked} iconColor="text-[#245A81]" iconBg="bg-[#245A81]/10" />
                <StatCard title="Pending" value={homeworkData.pending_submissions} icon={BookMarked} iconColor="text-[#F59E0B]" iconBg="bg-[#F59E0B]/10" />
                <StatCard title="Late" value={homeworkData.late_submissions} icon={BookMarked} iconColor="text-[#DC2626]" iconBg="bg-[#DC2626]/10" />
                <StatCard title="Reviewed" value={homeworkData.reviewed_submissions} icon={BookMarked} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
              </div>

              <Card className="p-5 border border-[#E2E8F0]">
                <h3 className="text-sm font-bold text-[#17365D] mb-3">Class-Wise Homework Completion</h3>
                {homeworkData.class_wise?.length === 0 ? (
                  <EmptyState title="No Homework Records" message="No homework assignments found." icon={BookMarked} />
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                      <tr><th className="py-2 px-3">Class</th><th className="py-2 px-3">Homework Count</th><th className="py-2 px-3">Submissions Received</th><th className="py-2 px-3">Reviewed</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {homeworkData.class_wise.map((c) => (
                        <tr key={c.class_id}>
                          <td className="py-2 px-3 font-semibold">{c.class_name}</td>
                          <td className="py-2 px-3">{c.homework_count}</td>
                          <td className="py-2 px-3">{c.submissions_received}</td>
                          <td className="py-2 px-3 text-emerald-700 font-bold">{c.reviewed_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </div>
          )}

          {/* TRANSPORT REPORTS */}
          {activeTab === 'transport' && transportData && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <StatCard title="Active Vehicles" value={transportData.active_vehicles} icon={Bus} iconColor="text-[#17365D]" iconBg="bg-[#17365D]/10" />
                <StatCard title="Active Routes" value={transportData.active_routes} icon={Bus} iconColor="text-[#245A81]" iconBg="bg-[#245A81]/10" />
                <StatCard title="Students Using Transport" value={transportData.total_students_using_transport} icon={Users} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
                <StatCard title="Transport Fees Collected" value={`₹${Number(transportData.transport_fee_summary?.collected || 0).toLocaleString('en-IN')}`} subtitle={`Invoiced: ₹${Number(transportData.transport_fee_summary?.invoiced || 0).toLocaleString('en-IN')}`} icon={CreditCard} iconColor="text-[#3B82F6]" iconBg="bg-[#3B82F6]/10" />
              </div>

              <Card className="p-5 border border-[#E2E8F0]">
                <h3 className="text-sm font-bold text-[#17365D] mb-3">Route-Wise Capacity Utilization</h3>
                {transportData.route_stats?.length === 0 ? (
                  <EmptyState title="No Routes" message="No transport routes configured." icon={Bus} />
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                      <tr><th className="py-2 px-3">Route</th><th className="py-2 px-3">Vehicle</th><th className="py-2 px-3">Occupied</th><th className="py-2 px-3">Capacity</th><th className="py-2 px-3">Utilization</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {transportData.route_stats.map((r) => (
                        <tr key={r.route_id}>
                          <td className="py-2 px-3 font-semibold">{r.route_name}</td>
                          <td className="py-2 px-3">{r.vehicle}</td>
                          <td className="py-2 px-3">{r.occupied}</td>
                          <td className="py-2 px-3">{r.capacity}</td>
                          <td className="py-2 px-3 font-bold text-[#17365D]">{r.utilization_percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </div>
          )}

          {/* AUDIT LOG VIEWER */}
          {activeTab === 'audit' && auditData && (
            <Card className="p-5 border border-[#E2E8F0] overflow-x-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-[#17365D]">Read-Only Audit Trail ({auditData.count ?? 0} entries)</h3>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Immutable Log
                </span>
              </div>
              {auditData.results?.length === 0 ? (
                <EmptyState title="No Audit Logs" message="No audit log entries match your filters." icon={ShieldCheck} />
              ) : (
                <>
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">User</th>
                        <th className="py-2.5 px-3">Action</th>
                        <th className="py-2.5 px-3">Module</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {auditData.results.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 px-3 whitespace-nowrap">{new Date(log.timestamp).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-3 font-semibold">{log.actor_name}</td>
                          <td className="py-2.5 px-3 font-bold text-[#17365D]">{log.action}</td>
                          <td className="py-2.5 px-3">{log.model_name}</td>
                          <td className="py-2.5 px-3 max-w-md truncate">{log.description}</td>
                          <td className="py-2.5 px-3 text-right">
                            <button onClick={() => setSelectedAudit(log)} className="text-[#245A81] font-bold hover:underline cursor-pointer">
                              <Eye className="w-4 h-4 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#F1F5F9] text-xs">
                    <span className="text-[#64748B]">Page {filters.page}</span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!auditData.previous}
                        onClick={() => setFilters((f) => ({ ...f, page: Math.max(1, f.page - 1) }))}
                      >
                        <ChevronLeft className="w-4 h-4" /> Prev
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!auditData.next}
                        onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                      >
                        Next <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </Card>
          )}
        </>
      )}

      {selectedAudit && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <h3 className="text-base font-extrabold text-[#17365D]">Audit Log Entry #{selectedAudit.id}</h3>
              <button onClick={() => setSelectedAudit(null)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="py-4 space-y-2.5 text-xs">
              <div><strong>Action:</strong> {selectedAudit.action}</div>
              <div><strong>Module:</strong> {selectedAudit.model_name} (ID: {selectedAudit.object_id || 'N/A'})</div>
              <div><strong>Actor:</strong> {selectedAudit.actor_name} ({selectedAudit.actor_username})</div>
              <div><strong>Timestamp:</strong> {new Date(selectedAudit.timestamp).toLocaleString('en-IN')}</div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <strong>Description:</strong>
                <p className="mt-1 text-[#475569]">{selectedAudit.description}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setSelectedAudit(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
