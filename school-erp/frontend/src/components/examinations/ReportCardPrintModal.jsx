import React from 'react';
import { Printer, X, GraduationCap } from 'lucide-react';
import Button from '../common/Button';

export default function ReportCardPrintModal({ isOpen, onClose, reportCard }) {
  if (!isOpen || !reportCard) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden print:m-0 print:border-none print:shadow-none">
        {/* Toolbar */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between print:hidden">
          <span className="text-xs font-bold uppercase tracking-wider text-[#17365D]">
            Official Academic Report Card
          </span>
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" icon={Printer} onClick={() => window.print()}>
              Print A4 Report Card
            </Button>
            <button type="button" onClick={onClose} className="p-1 rounded text-[#94A3B8] hover:text-[#1E293B]">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Report Card */}
        <div className="p-8 text-[#1E293B] space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between pb-5 border-b-2 border-[#17365D]">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#17365D] text-white flex items-center justify-center">
                <GraduationCap className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[#17365D] uppercase">School ERP Academy</h1>
                <p className="text-xs text-[#64748B]">
                  Official Statement of Marks • {reportCard.exam_name} ({reportCard.academic_year})
                </p>
              </div>
            </div>
            <div className="text-right">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold ${
                  reportCard.overall_status === 'PASS'
                    ? 'bg-green-100 text-[#16A34A]'
                    : reportCard.overall_status === 'FAIL'
                    ? 'bg-red-100 text-[#DC2626]'
                    : 'bg-amber-100 text-[#D97706]'
                }`}
              >
                RESULT: {reportCard.overall_status}
              </span>
            </div>
          </div>

          {/* Student Particulars */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F8FAFC] p-4 rounded-xl border border-[#E2E8F0] text-xs">
            <div>
              <span className="text-[#64748B] block">Student Name</span>
              <strong className="text-[#1E293B]">{reportCard.student_name}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block">Admission No</span>
              <strong className="font-mono text-[#17365D]">{reportCard.admission_number}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block">Class & Section</span>
              <strong className="text-[#1E293B]">{reportCard.class_section}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block">Attendance</span>
              <strong className="text-[#1E293B]">
                {reportCard.attendance_summary?.present_days || 0}/{reportCard.attendance_summary?.total_days || 0} (
                {reportCard.attendance_summary?.percentage || 0}%)
              </strong>
            </div>
          </div>

          {/* Subject-wise Marks Table */}
          <table className="w-full text-left border-collapse text-xs border border-[#CBD5E1]">
            <thead>
              <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#17365D] font-bold">
                <th className="py-2.5 px-3">Subject</th>
                <th className="py-2.5 px-3 text-right">Max Marks</th>
                <th className="py-2.5 px-3 text-right">Passing</th>
                <th className="py-2.5 px-3 text-right">Obtained</th>
                <th className="py-2.5 px-3 text-center">Grade</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD5E1]">
              {reportCard.subjects?.map((sub, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3 font-semibold">
                    {sub.subject_name} <span className="font-mono text-[10px] text-[#64748B]">({sub.subject_code})</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">{sub.maximum_marks}</td>
                  <td className="py-2.5 px-3 text-right font-mono text-[#64748B]">{sub.passing_marks}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">
                    {sub.marks_obtained !== null ? sub.marks_obtained : sub.result_status}
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold">{sub.grade || '—'}</td>
                  <td className="py-2.5 px-3 text-center font-bold">
                    <span
                      className={
                        sub.result_status === 'PASS'
                          ? 'text-[#16A34A]'
                          : sub.result_status === 'EXEMPT'
                          ? 'text-[#3B82F6]'
                          : 'text-[#DC2626]'
                      }
                    >
                      {sub.result_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#17365D]/5 p-4 rounded-xl border border-[#17365D]/20 text-xs">
            <div>
              <span className="text-[#64748B] block">Grand Total</span>
              <strong className="text-sm text-[#17365D] font-mono">
                {reportCard.total_obtained ?? 'Incomplete'} / {reportCard.total_maximum ?? '—'}
              </strong>
            </div>
            <div>
              <span className="text-[#64748B] block">Overall Percentage</span>
              <strong className="text-sm text-[#17365D]">
                {reportCard.overall_percentage ? `${reportCard.overall_percentage}%` : 'Incomplete'}
              </strong>
            </div>
            <div>
              <span className="text-[#64748B] block">Overall Grade</span>
              <strong className="text-sm text-[#17365D]">{reportCard.overall_grade || '—'}</strong>
            </div>
            <div>
              <span className="text-[#64748B] block">Class Rank</span>
              <strong className="text-sm text-[#17365D]">{reportCard.rank ? `#${reportCard.rank}` : '—'}</strong>
            </div>
          </div>

          {/* Remarks */}
          {(reportCard.teacher_remarks || reportCard.principal_remarks) && (
            <div className="space-y-2 text-xs bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
              {reportCard.teacher_remarks && (
                <div><strong>Class Teacher Remarks:</strong> {reportCard.teacher_remarks}</div>
              )}
              {reportCard.principal_remarks && (
                <div><strong>Principal Remarks:</strong> {reportCard.principal_remarks}</div>
              )}
            </div>
          )}

          {/* Signatures */}
          <div className="pt-10 flex items-center justify-between text-xs font-semibold text-[#1E293B]">
            <div>
              <div className="w-36 border-b border-black mb-1 pt-6" />
              <span>Class Teacher</span>
            </div>
            <div>
              <div className="w-36 border-b border-black mb-1 pt-6" />
              <span>Controller of Exams</span>
            </div>
            <div className="text-right">
              <div className="w-36 border-b border-black mb-1 pt-6" />
              <span>Principal Signature</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
