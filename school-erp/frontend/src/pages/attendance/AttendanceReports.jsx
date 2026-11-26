import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Calendar,
  Building2,
  TrendingUp,
  AlertCircle,
  Users,
  CheckCircle2,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import LoadingState from '../../components/dashboard/LoadingState';
import { attendanceService } from '../../services/attendanceService';
import { academicService } from '../../services/academicService';

export default function AttendanceReports() {
  const [sections, setSections] = useState([]);
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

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

  const loadReportData = async () => {
    try {
      setLoading(true);
      const data = await attendanceService.getDailySummary({
        date: selectedDate,
        section_id: selectedSection || undefined,
      });
      setSummary(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
  }, [selectedDate, selectedSection]);

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const blob = await attendanceService.exportCsv({
        date: selectedDate || undefined,
        section_id: selectedSection || undefined,
      });
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `attendance_report_${selectedDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (err) {
      alert('CSV export failed. Ensure administrative privileges.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <DashboardLayout>
      <PageHeader
        title="Attendance Reports & Analytics"
        subtitle="Institutional attendance ratios, section-level performance comparisons, and compliance exports."
        breadcrumbs={[
          { label: 'Principal', path: '/principal/dashboard' },
          { label: 'Attendance', path: '/principal/attendance' },
          { label: 'Reports' },
        ]}
        badge="Analytics & Audit"
        action={
          <Button
            variant="primary"
            size="md"
            icon={Download}
            onClick={handleExportCsv}
            disabled={exporting}
          >
            {exporting ? 'Exporting...' : 'Export CSV Report'}
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[#64748B] block mb-1.5">
              Select Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[#64748B] block mb-1.5">
              Filter by Class Section
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] outline-none cursor-pointer"
            >
              <option value="">School-Wide (All Sections)</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.academic_class_name} - {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {loading || !summary ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Generating analytical metrics..." />
        </div>
      ) : (
        <>
          {/* Top Analytical Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard
              title="Students Tracked"
              value={summary.total_enrolled}
              subtitle="Current enrollment"
              icon={Users}
              iconColor="text-[#17365D]"
              iconBg="bg-[#17365D]/10"
            />
            <StatCard
              title="Attendance Rate"
              value={`${summary.attendance_percentage}%`}
              subtitle="Daily weighted average"
              icon={TrendingUp}
              iconColor="text-[#16A34A]"
              iconBg="bg-[#16A34A]/10"
            />
            <StatCard
              title="Total Present"
              value={summary.present_count + summary.late_count + summary.half_day_count}
              subtitle="Present + Late + Half Day"
              icon={CheckCircle2}
              iconColor="text-[#245A81]"
              iconBg="bg-[#245A81]/10"
            />
            <StatCard
              title="Absence Ratio"
              value={summary.absent_count + summary.leave_count}
              subtitle={`${summary.absent_count} Absent, ${summary.leave_count} Leave`}
              icon={AlertCircle}
              iconColor="text-[#DC2626]"
              iconBg="bg-[#DC2626]/10"
            />
          </div>

          {/* Section Comparative Performance Table */}
          <Card className="p-6 border border-[#E2E8F0]">
            <div className="pb-4 border-b border-[#F1F5F9] mb-4">
              <h3 className="text-base font-bold text-[#1E293B]">Section Compliance Overview</h3>
              <p className="text-xs text-[#64748B]">
                Attendance verification status across active classes.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="py-3 px-4">Class & Section</th>
                    <th className="py-3 px-4">Enrolled Count</th>
                    <th className="py-3 px-4">Recorded Attendance</th>
                    <th className="py-3 px-4">Register Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {summary.section_summaries && summary.section_summaries.length > 0 ? (
                    summary.section_summaries.map((sec) => (
                      <tr key={sec.section_id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-[#1E293B]">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-[#3B82F6]" />
                            <span>{sec.full_name}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#64748B]">{sec.total_students} Students</td>
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#17365D]">
                          {sec.marked_students} / {sec.total_students}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              sec.is_completed
                                ? 'bg-[#16A34A]/10 text-[#16A34A]'
                                : 'bg-[#DC2626]/10 text-[#DC2626]'
                            }`}
                          >
                            {sec.is_completed ? 'Submitted' : 'Pending Action'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-[#94A3B8]">
                        No sections available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </DashboardLayout>
  );
}
