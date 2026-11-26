import React from 'react';
import { Pin, Calendar, Paperclip, Users, Eye, Edit2, Trash2 } from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';
import NoticeCategoryBadge from './NoticeCategoryBadge';
import NoticePriorityBadge from './NoticePriorityBadge';
import { formatIndianDate } from '../homework/DeadlineIndicator';

export default function NoticeCard({
  notice,
  canManage = false,
  canPin = false,
  onView,
  onEdit,
  onDelete,
  onTogglePin,
}) {
  return (
    <Card
      className={`p-5 border transition-all flex flex-col justify-between shadow-xs ${
        notice.is_pinned
          ? 'border-[#17365D]/40 bg-[#F8FAFC]'
          : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
      }`}
    >
      <div>
        {/* Badges Row */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {notice.is_pinned && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-[#17365D] text-white px-2 py-0.5 rounded-md">
                <Pin className="w-3 h-3" /> Pinned
              </span>
            )}
            <NoticeCategoryBadge category={notice.category} />
            <NoticePriorityBadge priority={notice.priority} />
            {!notice.is_published && (
              <span className="text-[10px] font-bold bg-amber-50 text-[#D97706] px-2 py-0.5 rounded-md border border-amber-200">
                {notice.scheduled_for ? 'Scheduled' : 'Draft'}
              </span>
            )}
          </div>
        </div>

        {/* Title & Body */}
        <h3 className="text-base font-bold text-[#1E293B] mb-1.5 line-clamp-1">{notice.title}</h3>
        <p className="text-xs text-[#64748B] line-clamp-3 mb-4 leading-relaxed">
          {notice.description}
        </p>

        {/* Meta Info */}
        <div className="space-y-1.5 pt-3 border-t border-[#F1F5F9] text-[11px] text-[#64748B]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#3B82F6]" />
              Published: {formatIndianDate(notice.published_at)}
            </span>
            {notice.expiry_date && (
              <span>Expires: {formatIndianDate(notice.expiry_date)}</span>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3 text-[#16A34A]" />
              {notice.audience_display}
              {notice.target_sections_names?.length > 0 && ` (${notice.target_sections_names.join(', ')})`}
            </span>
            {notice.attachment && (
              <span className="inline-flex items-center gap-1 text-[#3B82F6] font-semibold">
                <Paperclip className="w-3 h-3" /> File
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
        <Button variant="secondary" size="sm" icon={Eye} onClick={() => onView && onView(notice)}>
          Read Notice
        </Button>

        {canManage && (
          <div className="flex items-center gap-1">
            {canPin && (
              <button
                type="button"
                onClick={() => onTogglePin && onTogglePin(notice)}
                className={`p-1.5 rounded-lg transition-colors ${
                  notice.is_pinned ? 'text-[#17365D] bg-[#17365D]/10' : 'text-[#64748B] hover:bg-[#F1F5F9]'
                }`}
                title={notice.is_pinned ? 'Unpin Notice' : 'Pin Notice'}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onEdit && onEdit(notice)}
              className="p-1.5 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F1F5F9] rounded-lg"
              title="Edit Notice"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete && onDelete(notice)}
              className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-lg"
              title="Delete Notice"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}
