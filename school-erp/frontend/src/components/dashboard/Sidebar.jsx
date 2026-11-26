import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Building2,
  Layers,
  BookOpen,
  CalendarCheck,
  Table2,
  BookMarked,
  CreditCard,
  Award,
  Bus,
  Calendar,
  BellRing,
  MessageSquare,
  FileBarChart2,
  Settings,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';

export default function Sidebar({
  role,
  isCollapsed,
  setIsCollapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const { logout, user } = useAuth();
  const location = useLocation();

  const getMenuItems = () => {
    switch (role) {
      case 'PRINCIPAL':
        return [
          { label: 'Dashboard', path: '/principal/dashboard', icon: LayoutDashboard },
          { label: 'User Accounts', path: '/principal/users', icon: Users },
          { label: 'Students', path: '/principal/students', icon: GraduationCap },
          { label: 'Teachers', path: '/principal/teachers', icon: Users },
          { label: 'Classes & Sections', path: '/principal/classes', icon: Building2 },
          { label: 'Subjects', path: '/principal/subjects', icon: BookOpen },
          { label: 'Faculty Assignments', path: '/principal/assignments', icon: Layers },
          { label: 'Attendance', path: '/principal/attendance', icon: CalendarCheck },
          { label: 'Timetable', path: '/principal/timetable', icon: Table2 },
          { label: 'Homework', path: '/principal/homework', icon: BookMarked },
          { label: 'Fees', path: '/principal/fees', icon: CreditCard },
          { label: 'Examinations', path: '/principal/examinations', icon: Award },
          { label: 'Transport', path: '/principal/transport', icon: Bus },
          { label: 'Events', path: '/principal/events', icon: Calendar },
          { label: 'Notices', path: '/principal/notices', icon: BellRing },
          { label: 'Messages', path: '/principal/messages', icon: MessageSquare },
          { label: 'Reports', path: '/principal/reports', icon: FileBarChart2 },
          { label: 'Audit Logs', path: '/principal/audit-logs', icon: Settings },
          { label: 'Settings', path: '/principal/settings', icon: Settings },
        ];
      case 'TEACHER':
        return [
          { label: 'Dashboard', path: '/teacher/dashboard', icon: LayoutDashboard },
          { label: 'My Classes', path: '/teacher/classes', icon: Building2 },
          { label: 'My Subjects', path: '/teacher/subjects', icon: BookOpen },
          { label: 'Attendance', path: '/teacher/attendance', icon: CalendarCheck },
          { label: 'Timetable', path: '/teacher/timetable', icon: Table2 },
          { label: 'Homework', path: '/teacher/homework', icon: BookMarked },
          { label: 'Examinations', path: '/teacher/examinations', icon: Award },
          { label: 'Messages', path: '/teacher/messages', icon: MessageSquare },
          { label: 'Notices', path: '/teacher/notices', icon: BellRing },
          { label: 'Events', path: '/teacher/events', icon: Calendar },
          { label: 'Reports', path: '/teacher/reports', icon: FileBarChart2 },
          { label: 'Profile', path: '/teacher/profile', icon: User },
        ];
      case 'STUDENT':
        return [
          { label: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
          { label: 'My Timetable', path: '/student/timetable', icon: Table2 },
          { label: 'My Attendance', path: '/student/attendance', icon: CalendarCheck },
          { label: 'Homework', path: '/student/homework', icon: BookMarked },
          { label: 'Examinations & Results', path: '/student/examinations', icon: Award },
          { label: 'Fees', path: '/student/fees', icon: CreditCard },
          { label: 'Transport', path: '/student/transport', icon: Bus },
          { label: 'Notices', path: '/student/notices', icon: BellRing },
          { label: 'Messages', path: '/student/messages', icon: MessageSquare },
          { label: 'Events', path: '/student/events', icon: Calendar },
          { label: 'Profile', path: '/student/profile', icon: User },
        ];
      case 'PARENT':
        return [
          { label: 'Dashboard', path: '/parent/dashboard', icon: LayoutDashboard },
          { label: 'My Children', path: '/parent/children', icon: Users },
          { label: 'Attendance', path: '/parent/attendance', icon: CalendarCheck },
          { label: 'Timetable', path: '/parent/timetable', icon: Table2 },
          { label: 'Homework', path: '/parent/homework', icon: BookMarked },
          { label: 'Examinations & Results', path: '/parent/examinations', icon: Award },
          { label: 'Fees', path: '/parent/fees', icon: CreditCard },
          { label: 'Transport', path: '/parent/transport', icon: Bus },
          { label: 'Notices', path: '/parent/notices', icon: BellRing },
          { label: 'Messages', path: '/parent/messages', icon: MessageSquare },
          { label: 'Events', path: '/parent/events', icon: Calendar },
          { label: 'Profile', path: '/parent/profile', icon: User },
        ];
      default:
        return [];
    }
  };

  const menuItems = getMenuItems();

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#17365D] text-white select-none">
      {/* Brand Header */}
      <div className={`flex items-center justify-between p-4 border-b border-white/10 ${isCollapsed ? 'px-2' : 'px-5'}`}>
        {!isCollapsed ? (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center font-bold text-white shadow-inner">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-white leading-tight">
                School<span className="text-[#3B82F6]">ERP</span>
              </span>
              <span className="text-[10px] text-white/60 uppercase tracking-widest font-medium">
                {role} PORTAL
              </span>
            </div>
          </div>
        ) : (
          <div className="mx-auto w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center font-bold text-white">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
        )}

        {/* Mobile close button */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin scrollbar-thumb-white/10">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setMobileOpen(false)}
              title={isCollapsed ? item.label : undefined}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                isActive
                  ? 'bg-white/15 text-white shadow-sm ring-1 ring-white/20'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              } ${isCollapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Collapse Toggle (Desktop only) */}
      <div className="hidden md:block p-3 border-t border-white/10">
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors ${
            isCollapsed ? 'justify-center px-1' : ''
          }`}
        >
          {isCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span>Collapse Sidebar</span>
            </>
          )}
        </button>
      </div>

      {/* Bottom User & Sign Out */}
      <div className={`p-3 border-t border-white/10 bg-black/15 ${isCollapsed ? 'text-center' : ''}`}>
        {!isCollapsed ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{user?.full_name || user?.username}</p>
              <p className="text-[10px] text-white/60 truncate">{user?.email || role}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="p-1.5 rounded-lg text-white/70 hover:text-[#DC2626] hover:bg-white/10 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={logout}
            className="p-2 rounded-xl text-white/70 hover:text-[#DC2626] hover:bg-white/10 transition-colors mx-auto"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden md:block fixed inset-y-0 left-0 z-30 transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Backdrop & Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-72 max-w-full shadow-2xl transition-transform animate-in slide-in-from-left">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
