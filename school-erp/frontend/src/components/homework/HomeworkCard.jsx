import React from 'react';
import { BookOpen, Building2, FileText, Award, ArrowRight, Paperclip } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import SubmissionStatusBadge from './SubmissionStatusBadge';
import DeadlineIndicator, { formatIndianDate } from './DeadlineIndicator';

export default function HomeworkCard({
  homework,
  role = 'STUDENT',
  onViewDetails,
  onSubmitWork,
  onReviewSubmissions,
}) {
  const stats = homework.submission_stats || {};
  const mySub = homework.my_submission;
  const isCompleted = mySub && ['SUBMITTED', 'LATE', 'REVIEWED'].includes(mySub.status);

  const completionPct =
    stats.total_students > 0 ? Math.round((stats.turned_in / stats.total_students) * 100) : 0;

  return (
    <Card className="p-5 border border-[#E2E8F0] hover:border-[#CBD5E1] transition-all flex flex-col justify-between shadow-xs">
      <div>
        {/* Top Badges */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#17365D]/10 text-[#17365D] px-2.5 py-0.5 rounded-md">
              <BookOpen className="w-3 h-3" />
              {homework.subject_name}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-[#F1F5F9] text-[#64748B] px-2 py-0.5 rounded-md">
              <Building2 className="w-3 h-3 text-[#3B82F6]" />
              {homework.class_section_name}
            </span>
            {!homework.is_published && (
              <span className="text-[11px] font-bold bg-amber-50 text-[#D97706] px-2 py-0.5 rounded-md border border-amber-200">
                Draft
              </span>
            )}
          </div>

          {(role === 'STUDENT' || role === 'PARENT') && mySub && (
            <SubmissionStatusBadge
              status={mySub.status}
              resubmissionRequested={mySub.resubmission_requested}
            />
          )}
        </div>

        {/* Title & Description */}
        <h3 className="text-base font-bold text-[#1E293B] mb-1.5 line-clamp-1">{homework.title}</h3>
        <p className="text-xs text-[#64748B] line-clamp-2 mb-4 leading-relaxed">
          {homework.description}
        </p>

        {/* Meta Row */}
        <div className="space-y-2 pt-3 border-t border-[#F1F5F9] text-xs">
          <div className="flex items-center justify-between">
            <DeadlineIndicator dueDate={homework.due_date} isCompleted={isCompleted} />
            <span className="inline-flex items-center gap-1 font-semibold text-[#17365D]">
              <Award className="w-3.5 h-3.5 text-[#16A34A]" /> Max: {homework.max_marks}
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#64748B]">
            <span>Assigned: {formatIndianDate(homework.assigned_date)}</span>
            {homework.attachment && (
              <span className="inline-flex items-center gap-1 text-[#3B82F6] font-medium">
                <Paperclip className="w-3 h-3" /> Attachment
              </span>
            )}
          </div>
        </div>

        {/* Teacher/Principal Submission Progress */}
        {(role === 'TEACHER' || role === 'PRINCIPAL') && (
          <div className="mt-4 pt-3 border-t border-[#F1F5F9]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#64748B] font-medium">Submission Progress</span>
              <span className="font-bold text-[#17365D]">
                {stats.turned_in || 0} / {stats.total_students || 0} ({completionPct}%)
              </span>
            </div>
            <div className="w-full bg-[#E2E8F0] h-2 rounded-full overflow-hidden">
              <div
                className="bg-[#16A34A] h-full rounded-full transition-all"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Student/Parent Marks & Feedback Preview */}
        {(role === 'STUDENT' || role === 'PARENT') && mySub?.status === 'REVIEWED' && (
          <div className="mt-4 p-2.5 rounded-xl bg-green-50 border border-green-100 text-xs flex items-center justify-between">
            <span className="font-semibold text-[#16A34A]">Graded Marks:</span>
            <span className="font-extrabold text-[#17365D]">
              {mySub.marks_obtained} / {homework.max_marks}
            </span>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-5 pt-3 border-t border-[#F1F5F9] flex items-center justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={() => onViewDetails && onViewDetails(homework)}>
          View Details
        </Button>

        {role === 'STUDENT' && (
          <Button
            variant={isCompleted && !mySub?.resubmission_requested ? 'outline' : 'primary'}
            size="sm"
            icon={ArrowRight}
            onClick={() => onSubmitWork && onSubmitWork(homework)}
          >
            {mySub?.resubmission_requested
              ? 'Resubmit'
              : isCompleted
              ? 'View Submission'
              : 'Submit Work'}
          </Button>
        )}

        {(role === 'TEACHER' || role === 'PRINCIPAL') && (
          <Button
            variant="primary"
            size="sm"
            icon={FileText}
            onClick={() => onReviewSubmissions && onReviewSubmissions(homework)}
          >
            Submissions ({stats.turned_in || 0})
          </Button>
        )}
      </div>
    </Card>
  );
}
