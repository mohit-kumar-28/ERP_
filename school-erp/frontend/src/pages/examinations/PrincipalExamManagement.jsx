import React, { useState, useEffect } from 'react';
import {
  Award,
  Plus,
  Calendar,
  CheckCircle2,
  Lock,
  Unlock,
  RotateCcw,
  Download,
  Printer,
  AlertCircle,
  BookOpen,
  Send,
  BarChart3,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import DataTable from '../../components/common/DataTable';
import ReportCardPrintModal from '../../components/examinations/ReportCardPrintModal';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { examService } from '../../services/examService';
import { academicService } from '../../services/academicService';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';

export default function PrincipalExamManagement() {
  const [activeTab, setActiveTab] = useState('exams'); // exams | review | grades | analytics
  const [loading, setLoading] = useState(true);

  const [exams, setExams] = useState([]);
  const [examSubjects, setExamSubjects] = useState([]);
  const [gradeScales, setGradeScales] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);

  // Analytics / Preview state
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [analyticsData, setAnalyticsData] = useState(null);
  const [previewResults, setPreviewResults] = useState([]);
  const [activeReportCard, setActiveReportCard] = useState(null);

  // Modals
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [isPaperModalOpen, setIsPaperModalOpen] = useState(false);
  const [isGradeModalOpen, setIsGradeModalOpen] = useState(false);
  const [isReasonModalOpen, setIsReasonModalOpen] = useState(false);
  const [reasonAction, setReasonAction] = useState(null); // { type: 'return'|'unlock'|'unpublish', id }
  const [reasonText, setReasonText] = useState('');

  const [examForm, setExamForm] = useState({
    name: '',
    exam_type: 'MID_TERM',
    academic_year: '',
    section: '',
    start_date: '',
    end_date: '',
    description: '',
    enable_rank: true,
  });

  const [paperForm, setPaperForm] = useState({
    exam: '',
    subject: '',
    section: '',
    maximum_marks: '100',
    passing_marks: '40',
    exam_date: '',
    start_time: '09:00',
    end_time: '12:00',
    room_number: '',
  });

  const [gradeForm, setGradeForm] = useState({
    grade: '',
    min_percentage: '',
    max_percentage: '',
    grade_point: '0',
    is_passing: true,
    description: '',
  });

  const [formError, setFormError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4500);
  };

  useEffect(() => {
    Promise.all([
      academicService.getYears(),
      academicService.getSections({ page_size: 100 }),
      academicService.getSubjects({ page_size: 100 }),
    ])
      .then(([yrRes, secRes, subRes]) => {
        const yrs = yrRes.results || yrRes;
        const secs = secRes.results || secRes;
        setAcademicYears(yrs);
        setSections(secs);
        setSubjects(subRes.results || subRes);
        const activeYr = yrs.find((y) => y.is_active);
        if (activeYr) setExamForm((p) => ({ ...p, academic_year: activeYr.id }));
        if (secs.length > 0) setSelectedSectionId(String(secs[0].id));
      })
      .catch(() => {});
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [exRes, esRes, grRes] = await Promise.all([
        examService.getExams(),
        examService.getExamSubjects(),
        examService.getGradeScales(),
      ]);
      const exList = exRes.results || exRes;
      setExams(exList);
      setExamSubjects(esRes.results || esRes);
      setGradeScales(grRes.results || grRes);
      if (!selectedExamId && exList.length > 0) {
        setSelectedExamId(String(exList[0].id));
      }
    } catch (err) {
      showToast('Failed to load examination data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (activeTab === 'analytics' && selectedExamId) {
      Promise.all([
        examService.getAnalytics(selectedExamId, { section_id: selectedSectionId || undefined }),
        selectedSectionId
          ? examService.previewResults(selectedExamId, { section_id: selectedSectionId })
          : Promise.resolve({ students: [] }),
      ])
        .then(([anRes, prevRes]) => {
          setAnalyticsData(anRes);
          setPreviewResults(prevRes.students || []);
        })
        .catch(() => {});
    }
  }, [activeTab, selectedExamId, selectedSectionId]);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await examService.createExam({
        ...examForm,
        section: examForm.section ? Number(examForm.section) : null,
      });
      showToast('Examination created successfully.');
      setIsExamModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Invalid examination fields.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreatePaper = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await examService.createExamSubject({
        ...paperForm,
        exam: Number(paperForm.exam),
        subject: Number(paperForm.subject),
        section: paperForm.section ? Number(paperForm.section) : null,
      });
      showToast('Subject paper scheduled successfully.');
      setIsPaperModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Schedule conflict or invalid marks.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateGrade = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await examService.createGradeScale(gradeForm);
      showToast('Grade boundary added.');
      setIsGradeModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Invalid grade boundary.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSeedGrades = async () => {
    try {
      await examService.seedDefaultGrades();
      showToast('Default school grading scale initialized.');
      loadData();
    } catch (err) {
      showToast('Failed to seed grade scales.', 'error');
    }
  };

  const handlePublishResults = async (examId) => {
    try {
      await examService.publishResults(examId);
      showToast('Results published and notifications sent to students & parents!');
      loadData();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Cannot publish results yet.', 'error');
    }
  };

  const handleConfirmReasonAction = async () => {
    if (!reasonText.trim() || !reasonAction) return;
    setActionLoading(true);
    try {
      if (reasonAction.type === 'return') {
        await examService.returnSubjectMarks(reasonAction.id, reasonText.trim());
        showToast('Marks returned to teacher for correction.');
      } else if (reasonAction.type === 'unlock') {
        await examService.unlockSubjectMarks(reasonAction.id, reasonText.trim());
        showToast('Marks unlocked with audit trail.');
      } else if (reasonAction.type === 'unpublish') {
        await examService.unpublishResults(reasonAction.id, reasonText.trim());
        showToast('Results unpublished.');
      }
      setIsReasonModalOpen(false);
      setReasonText('');
      loadData();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Operation failed.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const examColumns = [
    {
      key: 'name',
      label: 'Examination',
      render: (v, r) => (
        <div>
          <div className="font-bold text-sm text-[#1E293B]">{v}</div>
          <div className="text-xs text-[#64748B]">{r.exam_type_display} • {r.section_name}</div>
        </div>
      ),
    },
    {
      key: 'start_date',
      label: 'Schedule',
      render: (v, r) => (
        <span className="text-xs text-[#64748B]">
          {formatIndianDate(v)} – {formatIndianDate(r.end_date)}
        </span>
      ),
    },
    {
      key: 'exam_subjects',
      label: 'Papers',
      render: (v) => <span className="font-mono text-xs font-bold text-[#17365D]">{v?.length || 0} Subjects</span>,
    },
    {
      key: 'results_published',
      label: 'Results',
      render: (pub) => (
        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${pub ? 'bg-green-50 text-[#16A34A]' : 'bg-amber-50 text-[#D97706]'}`}>
          {pub ? 'Published' : 'Pending'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      cellClassName: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setPaperForm({
                exam: row.id,
                subject: subjects[0]?.id || '',
                section: row.section || '',
                maximum_marks: '100',
                passing_marks: '40',
                exam_date: row.start_date,
                start_time: '09:00',
                end_time: '12:00',
                room_number: '',
              });
              setFormError('');
              setIsPaperModalOpen(true);
            }}
          >
            Add Paper
          </Button>
          {!row.results_published ? (
            <Button variant="primary" size="sm" icon={Send} onClick={() => handlePublishResults(row.id)}>
              Publish Results
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setReasonAction({ type: 'unpublish', id: row.id });
                setReasonText('');
                setIsReasonModalOpen(true);
              }}
            >
              Unpublish
            </Button>
          )}
        </div>
      ),
    },
  ];

  const reviewColumns = [
    { key: 'exam_name', label: 'Examination', render: (v) => <span className="font-semibold text-xs text-[#1E293B]">{v}</span> },
    { key: 'subject_name', label: 'Subject', render: (v, r) => <span className="text-xs font-bold text-[#17365D]">{v} ({r.subject_code})</span> },
    { key: 'section_name', label: 'Section', render: (v) => <span className="text-xs text-[#64748B]">{v}</span> },
    { key: 'exam_date', label: 'Date', render: (v) => <span className="text-xs text-[#64748B]">{formatIndianDate(v)}</span> },
    {
      key: 'marks_status',
      label: 'Marks Status',
      render: (v, r) => (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#17365D]/10 text-[#17365D]">
          {r.marks_status_display}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Review & Lock',
      cellClassName: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1.5">
          {row.marks_status === 'SUBMITTED' && (
            <>
              <Button
                variant="primary"
                size="sm"
                icon={CheckCircle2}
                onClick={async () => {
                  await examService.approveSubjectMarks(row.id, 'Approved');
                  showToast('Subject marks approved.');
                  loadData();
                }}
              >
                Approve
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={RotateCcw}
                onClick={() => {
                  setReasonAction({ type: 'return', id: row.id });
                  setReasonText('');
                  setIsReasonModalOpen(true);
                }}
              >
                Return
              </Button>
            </>
          )}
          {row.marks_status === 'APPROVED' && (
            <Button
              variant="primary"
              size="sm"
              icon={Lock}
              onClick={async () => {
                await examService.lockSubjectMarks(row.id);
                showToast('Subject marks locked.');
                loadData();
              }}
            >
              Lock Marks
            </Button>
          )}
          {row.marks_status === 'LOCKED' && (
            <Button
              variant="outline"
              size="sm"
              icon={Unlock}
              onClick={() => {
                setReasonAction({ type: 'unlock', id: row.id });
                setReasonText('');
                setIsReasonModalOpen(true);
              }}
            >
              Unlock
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="Examinations & Results Center"
        subtitle="Manage exam schedules, subject papers, grading scales, marks approval, and report card publication."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Examinations' }]}
        badge="Controller of Examinations"
        action={
          <Button variant="primary" size="md" icon={Plus} onClick={() => { setFormError(''); setIsExamModalOpen(true); }}>
            Create Examination
          </Button>
        }
      />

      {toastMessage && (
        <div className={`mb-6 p-4 rounded-2xl text-white flex items-center justify-between text-xs ${toastMessage.type === 'error' ? 'bg-[#DC2626]' : 'bg-[#17365D]'}`}>
          <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4" /><span>{toastMessage.message}</span></div>
          <button onClick={() => setToastMessage(null)} className="font-bold underline">Dismiss</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-[#E2E8F0] pb-3">
        {[
          { id: 'exams', label: 'Examinations & Papers' },
          { id: 'review', label: 'Marks Review & Locking' },
          { id: 'grades', label: 'Grading Policy' },
          { id: 'analytics', label: 'Results & Report Cards' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === t.id ? 'bg-[#17365D] text-white shadow-xs' : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'exams' && (
        <DataTable columns={examColumns} data={exams} loading={loading} emptyTitle="No Examinations Scheduled" />
      )}

      {activeTab === 'review' && (
        <DataTable columns={reviewColumns} data={examSubjects} loading={loading} emptyTitle="No Subject Papers Found" />
      )}

      {activeTab === 'grades' && (
        <Card className="p-6 border border-[#E2E8F0]">
          <div className="flex items-center justify-between pb-4 border-b border-[#F1F5F9] mb-4">
            <div>
              <h3 className="text-base font-bold text-[#17365D]">Configured Grading Boundaries</h3>
              <p className="text-xs text-[#64748B]">Non-overlapping percentage ranges used for result calculation.</p>
            </div>
            <div className="flex gap-2">
              {gradeScales.length === 0 && (
                <Button variant="secondary" size="sm" onClick={handleSeedGrades}>Seed Standard Scale</Button>
              )}
              <Button variant="primary" size="sm" icon={Plus} onClick={() => { setFormError(''); setIsGradeModalOpen(true); }}>Add Grade</Button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {gradeScales.map((g) => (
              <div key={g.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-extrabold text-[#17365D]">{g.grade}</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${g.is_passing ? 'bg-green-100 text-[#16A34A]' : 'bg-red-100 text-[#DC2626]'}`}>
                    {g.is_passing ? 'PASS' : 'FAIL'}
                  </span>
                </div>
                <div className="text-xs font-mono font-semibold text-[#1E293B] mt-1">{g.min_percentage}% – {g.max_percentage}%</div>
                <div className="text-[11px] text-[#64748B] mt-0.5">{g.description || `GP: ${g.grade_point}`}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <Card className="p-4 border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-3">
              <select value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)} className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] font-semibold">
                <option value="">Select Examination</option>
                {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
              <select value={selectedSectionId} onChange={(e) => setSelectedSectionId(e.target.value)} className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] font-semibold">
                <option value="">All Sections</option>
                {sections.map((s) => <option key={s.id} value={s.id}>{s.academic_class_name} - {s.name}</option>)}
              </select>
            </div>
            {selectedExamId && (
              <Button
                variant="secondary"
                size="sm"
                icon={Download}
                onClick={async () => {
                  const blob = await examService.exportCsv(selectedExamId, { section_id: selectedSectionId || undefined });
                  const url = window.URL.createObjectURL(new Blob([blob]));
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `exam_${selectedExamId}_results.csv`;
                  a.click();
                }}
              >
                Export CSV
              </Button>
            )}
          </Card>

          {analyticsData && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Pass Percentage" value={`${analyticsData.pass_percentage}%`} subtitle={`${analyticsData.passed_count} Passed / ${analyticsData.failed_count} Failed`} icon={Award} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
              <StatCard title="Class Average" value={`${analyticsData.average_percentage}%`} subtitle={`${analyticsData.completed_count} Complete Results`} icon={BarChart3} iconColor="text-[#17365D]" iconBg="bg-[#17365D]/10" />
              <StatCard title="Highest Score" value={`${analyticsData.highest_percentage}%`} subtitle="Top cohort score" icon={CheckCircle2} iconColor="text-[#3B82F6]" iconBg="bg-[#3B82F6]/10" />
              <StatCard title="Incomplete Results" value={analyticsData.incomplete_count} subtitle="Missing subject marks" icon={AlertCircle} iconColor="text-[#F59E0B]" iconBg="bg-[#F59E0B]/10" />
            </div>
          )}

          <Card className="p-6 border border-[#E2E8F0]">
            <h3 className="text-base font-bold text-[#17365D] mb-4">Student Results & Report Cards</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-semibold uppercase">
                    <th className="py-3 px-4">Admission No</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Percentage</th>
                    <th className="py-3 px-4">Grade</th>
                    <th className="py-3 px-4">Rank</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Report Card</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {previewResults.map((r) => (
                    <tr key={r.student_id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono font-bold text-[#17365D]">{r.admission_number}</td>
                      <td className="py-3 px-4 font-semibold text-[#1E293B]">{r.student_name}</td>
                      <td className="py-3 px-4 font-mono">{r.total_obtained ?? '—'} / {r.total_maximum ?? '—'}</td>
                      <td className="py-3 px-4 font-bold">{r.overall_percentage ? `${r.overall_percentage}%` : 'Incomplete'}</td>
                      <td className="py-3 px-4 font-bold">{r.overall_grade || '—'}</td>
                      <td className="py-3 px-4 font-bold">{r.rank ? `#${r.rank}` : '—'}</td>
                      <td className="py-3 px-4 font-bold">{r.overall_status}</td>
                      <td className="py-3 px-4 text-right">
                        <Button variant="secondary" size="sm" icon={Printer} onClick={() => setActiveReportCard(r)}>
                          Report Card
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Modal: Create Exam */}
      {isExamModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
              <h3 className="text-lg font-bold text-[#17365D]">Create Examination</h3>
              <button onClick={() => setIsExamModalOpen(false)} className="text-[#94A3B8]">✕</button>
            </div>
            <form onSubmit={handleCreateExam} className="p-6 space-y-4">
              {formError && <div className="p-3 rounded-xl bg-red-50 text-xs text-[#DC2626]">{formError}</div>}
              <Input label="Examination Name" required value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} placeholder="e.g. Mid-Term Examination 2026" />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Exam Type</label>
                  <select value={examForm.exam_type} onChange={(e) => setExamForm({ ...examForm, exam_type: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="UNIT_TEST">Unit Test</option>
                    <option value="MONTHLY_TEST">Monthly Test</option>
                    <option value="MID_TERM">Mid-Term Examination</option>
                    <option value="HALF_YEARLY">Half-Yearly Examination</option>
                    <option value="ANNUAL">Annual Examination</option>
                    <option value="PRACTICAL">Practical Examination</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Academic Year</label>
                  <select required value={examForm.academic_year} onChange={(e) => setExamForm({ ...examForm, academic_year: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="">Select Year</option>
                    {academicYears.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Target Section (Optional)</label>
                <select value={examForm.section} onChange={(e) => setExamForm({ ...examForm, section: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">All Applicable Sections</option>
                  {sections.map((s) => <option key={s.id} value={s.id}>{s.academic_class_name} - {s.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Start Date" type="date" required value={examForm.start_date} onChange={(e) => setExamForm({ ...examForm, start_date: e.target.value })} />
                <Input label="End Date" type="date" required value={examForm.end_date} onChange={(e) => setExamForm({ ...examForm, end_date: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsExamModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Create Exam</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Subject Paper */}
      {isPaperModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
              <h3 className="text-lg font-bold text-[#17365D]">Schedule Exam Subject Paper</h3>
              <button onClick={() => setIsPaperModalOpen(false)} className="text-[#94A3B8]">✕</button>
            </div>
            <form onSubmit={handleCreatePaper} className="p-6 space-y-4">
              {formError && <div className="p-3 rounded-xl bg-red-50 text-xs text-[#DC2626]">{formError}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Subject</label>
                  <select required value={paperForm.subject} onChange={(e) => setPaperForm({ ...paperForm, subject: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="">Select Subject</option>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.subject_code})</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Section</label>
                  <select value={paperForm.section} onChange={(e) => setPaperForm({ ...paperForm, section: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="">All Exam Sections</option>
                    {sections.map((s) => <option key={s.id} value={s.id}>{s.academic_class_name} - {s.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Max Marks" type="number" min="1" required value={paperForm.maximum_marks} onChange={(e) => setPaperForm({ ...paperForm, maximum_marks: e.target.value })} />
                <Input label="Passing Marks" type="number" min="0" required value={paperForm.passing_marks} onChange={(e) => setPaperForm({ ...paperForm, passing_marks: e.target.value })} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Input label="Exam Date" type="date" required value={paperForm.exam_date} onChange={(e) => setPaperForm({ ...paperForm, exam_date: e.target.value })} />
                <Input label="Start Time" type="time" value={paperForm.start_time} onChange={(e) => setPaperForm({ ...paperForm, start_time: e.target.value })} />
                <Input label="End Time" type="time" value={paperForm.end_time} onChange={(e) => setPaperForm({ ...paperForm, end_time: e.target.value })} />
              </div>
              <Input label="Room / Hall" value={paperForm.room_number} onChange={(e) => setPaperForm({ ...paperForm, room_number: e.target.value })} placeholder="e.g. Exam Hall 1" />
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsPaperModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Schedule Paper</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Grade Scale */}
      {isGradeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#17365D]">Add Grade Boundary</h3>
            {formError && <div className="p-3 rounded-xl bg-red-50 text-xs text-[#DC2626]">{formError}</div>}
            <form onSubmit={handleCreateGrade} className="space-y-3">
              <Input label="Grade Label" required value={gradeForm.grade} onChange={(e) => setGradeForm({ ...gradeForm, grade: e.target.value })} placeholder="e.g. A+" />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Min %" type="number" step="0.01" required value={gradeForm.min_percentage} onChange={(e) => setGradeForm({ ...gradeForm, min_percentage: e.target.value })} />
                <Input label="Max %" type="number" step="0.01" required value={gradeForm.max_percentage} onChange={(e) => setGradeForm({ ...gradeForm, max_percentage: e.target.value })} />
              </div>
              <Input label="Description" value={gradeForm.description} onChange={(e) => setGradeForm({ ...gradeForm, description: e.target.value })} placeholder="e.g. Outstanding" />
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={gradeForm.is_passing} onChange={(e) => setGradeForm({ ...gradeForm, is_passing: e.target.checked })} /> Passing Grade
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsGradeModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit">Save Grade</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reason Input (Return / Unlock / Unpublish) */}
      {isReasonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#17365D] capitalize">{reasonAction?.type} Confirmation</h3>
            <p className="text-xs text-[#64748B]">Provide an official audit reason for this action:</p>
            <Input required value={reasonText} onChange={(e) => setReasonText(e.target.value)} placeholder="Enter reason..." />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsReasonModalOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleConfirmReasonAction} disabled={!reasonText.trim() || actionLoading}>Confirm</Button>
            </div>
          </div>
        </div>
      )}

      <ReportCardPrintModal isOpen={!!activeReportCard} onClose={() => setActiveReportCard(null)} reportCard={activeReportCard} />
    </DashboardLayout>
  );
}
