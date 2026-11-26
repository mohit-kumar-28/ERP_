import React, { useState, useEffect } from 'react';
import { Save, Send, Lock, AlertCircle, BookOpen } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { examService } from '../../services/examService';
import { studentService } from '../../services/academicService';

export default function TeacherMarksEntry() {
  const [examSubjects, setExamSubjects] = useState([]);
  const [selectedPaperId, setSelectedPaperId] = useState('');
  const [students, setStudents] = useState([]);
  const [marksMap, setMarksMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4500);
  };

  useEffect(() => {
    examService
      .getExamSubjects()
      .then((res) => {
        const list = res.results || res;
        setExamSubjects(list);
        if (list.length > 0) setSelectedPaperId(String(list[0].id));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activePaper = examSubjects.find((p) => p.id === Number(selectedPaperId));

  useEffect(() => {
    if (!activePaper) return;
    const loadRoster = async () => {
      setLoading(true);
      try {
        const [stuRes, marksRes] = await Promise.all([
          studentService.getAll({
            section: activePaper.section || undefined,
            status: 'ACTIVE',
            page_size: 100,
          }),
          examService.getMarks({ exam_subject: activePaper.id, page_size: 100 }),
        ]);
        const stuList = stuRes.results || stuRes;
        const mList = marksRes.results || marksRes;
        setStudents(stuList);

        const initial = {};
        stuList.forEach((s) => {
          const existing = mList.find((m) => m.student === s.id);
          initial[s.id] = {
            attendance_status: existing ? existing.attendance_status : 'PRESENT',
            marks_obtained: existing && existing.marks_obtained !== null ? String(existing.marks_obtained) : '',
            remarks: existing ? existing.remarks || '' : '',
          };
        });
        setMarksMap(initial);
      } catch (err) {
        showToast('Failed to load student roster.', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadRoster();
  }, [selectedPaperId]);

  const handleSave = async (isDraft) => {
    if (!activePaper) return;
    setSubmitting(true);
    try {
      const records = students.map((s) => {
        const entry = marksMap[s.id] || { attendance_status: 'PRESENT', marks_obtained: '', remarks: '' };
        return {
          student_id: s.id,
          attendance_status: entry.attendance_status,
          marks_obtained:
            entry.attendance_status === 'PRESENT' && entry.marks_obtained !== ''
              ? entry.marks_obtained
              : null,
          remarks: entry.remarks || '',
        };
      });

      const res = await examService.bulkSubmitMarks({
        exam_subject_id: activePaper.id,
        is_draft: isDraft,
        records,
      });
      showToast(res.detail);
      const updatedPapers = await examService.getExamSubjects();
      setExamSubjects(updatedPapers.results || updatedPapers);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to save marks. Check validation rules.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const isLockedOrApproved = activePaper && ['APPROVED', 'LOCKED'].includes(activePaper.marks_status);

  return (
    <DashboardLayout>
      <PageHeader
        title="Examination Marks Entry"
        subtitle="Enter student subject scores, mark absentees or exemptions, and submit for Principal approval."
        breadcrumbs={[{ label: 'Teacher', path: '/teacher/dashboard' }, { label: 'Examinations' }]}
        badge="Faculty Evaluation"
      />

      {toastMessage && (
        <div className={`mb-6 p-4 rounded-2xl text-white flex items-center justify-between text-xs ${toastMessage.type === 'error' ? 'bg-[#DC2626]' : 'bg-[#17365D]'}`}>
          <span>{toastMessage.message}</span>
          <button onClick={() => setToastMessage(null)} className="font-bold underline">Dismiss</button>
        </div>
      )}

      <Card className="p-4 mb-6 border border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BookOpen className="w-5 h-5 text-[#17365D]" />
          <select
            value={selectedPaperId}
            onChange={(e) => setSelectedPaperId(e.target.value)}
            className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] font-semibold bg-white"
          >
            <option value="">Select Assigned Exam Paper</option>
            {examSubjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.exam_name} — {p.subject_name} ({p.section_name}) [{p.marks_status_display}]
              </option>
            ))}
          </select>
        </div>

        {activePaper && (
          <div className="flex items-center gap-2">
            {isLockedOrApproved ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-green-50 text-[#16A34A] text-xs font-bold border border-green-200">
                <Lock className="w-3.5 h-3.5" /> {activePaper.marks_status_display}
              </span>
            ) : (
              <>
                <Button variant="secondary" size="md" icon={Save} onClick={() => handleSave(true)} disabled={submitting}>
                  Save Draft
                </Button>
                <Button variant="primary" size="md" icon={Send} onClick={() => handleSave(false)} disabled={submitting}>
                  Submit for Review
                </Button>
              </>
            )}
          </div>
        )}
      </Card>

      {activePaper?.marks_status === 'RETURNED' && activePaper.review_remarks && (
        <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-[#B45309] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span><strong>Returned by Principal:</strong> {activePaper.review_remarks}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12"><LoadingState message="Loading roster..." /></div>
      ) : !activePaper ? (
        <Card className="p-12 text-center text-xs text-[#94A3B8]">No assigned examination papers found.</Card>
      ) : (
        <Card className="overflow-hidden border border-[#E2E8F0]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase text-[#64748B]">
                  <th className="py-3.5 px-4">Admission No</th>
                  <th className="py-3.5 px-4">Student Name</th>
                  <th className="py-3.5 px-4">Attendance</th>
                  <th className="py-3.5 px-4">Marks (Max: {activePaper.maximum_marks})</th>
                  <th className="py-3.5 px-4">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {students.map((s) => {
                  const row = marksMap[s.id] || { attendance_status: 'PRESENT', marks_obtained: '', remarks: '' };
                  return (
                    <tr key={s.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-[#17365D]">{s.admission_number}</td>
                      <td className="py-3 px-4 font-semibold text-[#1E293B]">{s.full_name}</td>
                      <td className="py-3 px-4">
                        <select
                          disabled={isLockedOrApproved}
                          value={row.attendance_status}
                          onChange={(e) =>
                            setMarksMap((prev) => ({
                              ...prev,
                              [s.id]: { ...row, attendance_status: e.target.value },
                            }))
                          }
                          className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E2E8F0] bg-white font-semibold"
                        >
                          <option value="PRESENT">Present</option>
                          <option value="ABSENT">Absent</option>
                          <option value="EXEMPT">Exempt</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max={activePaper.maximum_marks}
                          disabled={isLockedOrApproved || row.attendance_status !== 'PRESENT'}
                          value={row.attendance_status === 'PRESENT' ? row.marks_obtained : ''}
                          placeholder={row.attendance_status === 'PRESENT' ? '0.00' : row.attendance_status}
                          onChange={(e) =>
                            setMarksMap((prev) => ({
                              ...prev,
                              [s.id]: { ...row, marks_obtained: e.target.value },
                            }))
                          }
                          className="w-28 px-3 py-1.5 text-xs rounded-lg border border-[#E2E8F0] font-mono font-bold disabled:bg-[#F1F5F9]"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          disabled={isLockedOrApproved}
                          value={row.remarks}
                          onChange={(e) =>
                            setMarksMap((prev) => ({
                              ...prev,
                              [s.id]: { ...row, remarks: e.target.value },
                            }))
                          }
                          placeholder="Optional remarks..."
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#E2E8F0]"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </DashboardLayout>
  );
}
