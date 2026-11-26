import React, { useState, useRef, useEffect } from 'react';
import { User, LogOut, ChevronDown, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ProfileDropdown() {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const roleBadgeStyles = {
    PRINCIPAL: 'bg-[#17365D] text-white',
    TEACHER: 'bg-[#245A81] text-white',
    STUDENT: 'bg-[#3B82F6] text-white',
    PARENT: 'bg-[#059669] text-white',
  }[user?.role] || 'bg-[#17365D] text-white';

  const userInitials = (user?.full_name || user?.username || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 p-1.5 rounded-xl hover:bg-[#F5F7FB] transition-colors focus:outline-none"
        aria-label="User profile menu"
      >
        <div className="w-9 h-9 rounded-xl bg-[#17365D] text-white flex items-center justify-center text-xs font-bold shadow-sm">
          {userInitials}
        </div>
        <div className="hidden md:flex flex-col text-left">
          <span className="text-xs font-bold text-[#1E293B] leading-tight truncate max-w-[140px]">
            {user?.full_name || user?.username}
          </span>
          <span className="text-[10px] font-medium text-[#64748B] uppercase tracking-wider">
            {user?.role}
          </span>
        </div>
        <ChevronDown className="w-4 h-4 text-[#94A3B8] hidden md:block" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white shadow-xl border border-[#E2E8F0] p-3 z-50 animate-in fade-in zoom-in-95">
          <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] mb-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-[#1E293B] truncate">{user?.full_name}</span>
              <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${roleBadgeStyles}`}>
                {user?.role}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] truncate">@{user?.username}</p>
            {user?.email && <p className="text-[11px] text-[#94A3B8] truncate">{user?.email}</p>}
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#475569] rounded-lg">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              <span>Session Authenticated</span>
            </div>
          </div>

          <div className="pt-2 mt-2 border-t border-[#F1F5F9]">
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#DC2626]/5 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
