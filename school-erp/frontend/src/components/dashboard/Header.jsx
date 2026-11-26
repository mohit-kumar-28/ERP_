import React from 'react';
import { Menu, Calendar as CalendarIcon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from './NotificationBell';
import ProfileDropdown from './ProfileDropdown';

export default function Header({ onMenuClick, isCollapsed }) {
  const { user } = useAuth();

  const todayFormatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  const roleLabels = {
    PRINCIPAL: 'Principal Administration',
    TEACHER: 'Faculty Workspace',
    STUDENT: 'Student Portal',
    PARENT: 'Parent Access',
  };

  return (
    <header className="sticky top-0 z-20 bg-white border-b border-[#E2E8F0] h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between">
      {/* Left: Mobile Toggle & Context */}
      <div className="flex items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={onMenuClick}
          className="md:hidden p-2 rounded-xl text-[#64748B] hover:text-[#17365D] hover:bg-[#F5F7FB] focus:outline-none"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#17365D]">
          <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-[#17365D]/5 text-[#17365D] border border-[#17365D]/10">
            {roleLabels[user?.role] || 'School ERP'}
          </span>
          <span className="text-[#94A3B8] hidden sm:inline">•</span>
          <span className="hidden lg:flex items-center gap-1.5 text-[#64748B] font-medium">
            <CalendarIcon className="w-3.5 h-3.5 text-[#3B82F6]" />
            {todayFormatted}
          </span>
        </div>
      </div>

      {/* Right: Notifications & Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        <NotificationBell />
        <div className="h-6 w-px bg-[#E2E8F0] my-auto" />
        <ProfileDropdown />
      </div>
    </header>
  );
}
