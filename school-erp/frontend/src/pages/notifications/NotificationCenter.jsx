import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Check, Clock, ExternalLink } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import FilterDropdown from '../../components/common/FilterDropdown';
import Pagination from '../../components/common/Pagination';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { notificationService } from '../../services/notificationService';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';
import { useAuth } from '../../context/AuthContext';

export default function NotificationCenter() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const role = user?.role || 'STUDENT';

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [readFilter, setReadFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await notificationService.getAll({
        notification_type: typeFilter || undefined,
        is_read: readFilter !== '' ? readFilter : undefined,
        page: currentPage,
      });
      if (res.results) {
        setNotifications(res.results);
        setTotalCount(res.count);
      } else {
        setNotifications(res);
        setTotalCount(res.length);
      }
    } catch (err) {
      console.error('Failed to load notifications', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [typeFilter, readFilter, currentPage]);

  const handleMarkRead = async (notif) => {
    try {
      if (!notif.is_read) {
        await notificationService.markAsRead(notif.id);
        fetchNotifications();
      }
      if (notif.target_url) {
        navigate(notif.target_url);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      fetchNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <DashboardLayout>
      <PageHeader
        title="Notification Center"
        subtitle="Personalized alerts for attendance updates, homework deadlines, circulars, and examinations."
        breadcrumbs={[
          { label: role.charAt(0) + role.slice(1).toLowerCase(), path: `/${role.toLowerCase()}/dashboard` },
          { label: 'Notifications' },
        ]}
        badge="Activity Feed"
        action={
          <Button variant="primary" size="md" icon={CheckCheck} onClick={handleMarkAllRead}>
            Mark All as Read
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4 mb-6 border border-[#E2E8F0]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FilterDropdown
            label="Filter by Module"
            value={typeFilter}
            onChange={(val) => {
              setTypeFilter(val);
              setCurrentPage(1);
            }}
            options={[
              { value: 'GENERAL_NOTICE', label: 'General Notice' },
              { value: 'HOMEWORK', label: 'Homework' },
              { value: 'ATTENDANCE', label: 'Attendance' },
              { value: 'TIMETABLE', label: 'Timetable' },
              { value: 'EXAM', label: 'Examination' },
              { value: 'FEES', label: 'Fees' },
              { value: 'EVENT', label: 'Event' },
            ]}
            placeholder="All Notification Types"
          />
          <FilterDropdown
            label="Filter by Read Status"
            value={readFilter}
            onChange={(val) => {
              setReadFilter(val);
              setCurrentPage(1);
            }}
            options={[
              { value: 'false', label: 'Unread Only' },
              { value: 'true', label: 'Read Only' },
            ]}
            placeholder="All Notifications"
          />
        </div>
      </Card>

      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading your notifications..." />
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
          <Bell className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
          <h3 className="text-base font-bold text-[#1E293B]">You're All Caught Up!</h3>
          <p className="text-xs text-[#64748B] mt-1">No notifications match your selected filters.</p>
        </div>
      ) : (
        <Card className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] overflow-hidden">
          {notifications.map((item) => (
            <div
              key={item.id}
              onClick={() => handleMarkRead(item)}
              className={`p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                item.is_read ? 'bg-white hover:bg-[#F8FAFC]' : 'bg-[#EFF6FF]/60 hover:bg-[#EFF6FF]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                    item.is_read ? 'bg-slate-200' : 'bg-[#3B82F6]'
                  }`}
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#17365D]/10 text-[#17365D]">
                      {item.type_display}
                    </span>
                    <span className="text-[11px] text-[#64748B] flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatIndianDate(item.created_at)}
                    </span>
                  </div>
                  <h4 className={`text-sm ${item.is_read ? 'font-medium text-[#1E293B]' : 'font-bold text-[#17365D]'}`}>
                    {item.title}
                  </h4>
                  <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{item.message}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.target_url && <ExternalLink className="w-4 h-4 text-[#94A3B8]" />}
                {!item.is_read && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMarkRead(item);
                    }}
                    className="p-1.5 rounded-lg text-[#3B82F6] hover:bg-blue-100 transition-colors"
                    title="Mark as Read"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      <div className="mt-4">
        <Pagination
          currentPage={currentPage}
          totalPages={Math.ceil(totalCount / pageSize) || 1}
          totalItems={totalCount}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>
    </DashboardLayout>
  );
}
