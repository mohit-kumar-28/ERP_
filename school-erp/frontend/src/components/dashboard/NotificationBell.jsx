import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Clock } from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import { formatIndianDate } from '../homework/DeadlineIndicator';
import { useAuth } from '../../context/AuthContext';

export default function NotificationBell() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);

  const loadNotifications = async () => {
    try {
      const [listRes, countRes] = await Promise.all([
        notificationService.getAll({ page: 1 }),
        notificationService.getUnreadCount(),
      ]);
      const items = listRes.results || listRes;
      setNotifications(items.slice(0, 6));
      setUnreadCount(countRes.unread_count ?? 0);
    } catch (err) {
      // Fail silently in header
    }
  };

  useEffect(() => {
    if (user) {
      loadNotifications();
    }
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleItemClick = async (item) => {
    try {
      if (!item.is_read) {
        await notificationService.markAsRead(item.id);
        loadNotifications();
      }
      setIsOpen(false);
      if (item.target_url) {
        navigate(item.target_url);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const rolePrefix = (user?.role || 'student').toLowerCase();

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) loadNotifications();
        }}
        className="relative p-2.5 rounded-xl text-[#64748B] hover:text-[#17365D] hover:bg-[#F5F7FB] transition-colors focus:outline-none cursor-pointer"
        aria-label="View notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#DC2626] text-[10px] font-bold text-white shadow-sm">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white shadow-xl border border-[#E2E8F0] p-4 z-50 animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between pb-3 border-b border-[#F1F5F9]">
            <h4 className="text-sm font-bold text-[#1E293B]">Notifications</h4>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-[#17365D] bg-[#F5F7FB] px-2 py-0.5 rounded-md">
                {unreadCount} Unread
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-semibold text-[#3B82F6] hover:underline flex items-center gap-1"
                >
                  <CheckCheck className="w-3 h-3" /> Read all
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-[#F1F5F9] max-h-80 overflow-y-auto my-2">
            {notifications.length === 0 ? (
              <p className="text-xs text-[#94A3B8] text-center py-6">No notifications yet</p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className="py-3 flex items-start gap-3 hover:bg-[#F8FAFC] px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      item.is_read ? 'bg-transparent' : 'bg-[#3B82F6]'
                    }`}
                  />
                  <div className="flex-1">
                    <p
                      className={`text-xs leading-snug ${
                        item.is_read ? 'font-medium text-[#64748B]' : 'font-bold text-[#1E293B]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#64748B] line-clamp-1 mt-0.5">{item.message}</p>
                    <p className="text-[10px] text-[#94A3B8] flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" /> {formatIndianDate(item.created_at)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-[#F1F5F9] text-center">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate(`/${rolePrefix}/notifications`);
              }}
              className="text-xs font-semibold text-[#17365D] hover:underline"
            >
              Open Notification Center
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
