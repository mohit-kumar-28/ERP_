import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  BookOpenCheck,
  GraduationCap,
  HeartHandshake,
  ArrowLeft,
  ArrowRight,
  Lock,
} from 'lucide-react';
import Logo from '../components/common/Logo';
import Card from '../components/common/Card';
import Button from '../components/common/Button';

export default function PortalSelection() {
  const navigate = useNavigate();

  const portals = [
    {
      id: 'principal',
      path: '/login/principal',
      title: 'Principal Login',
      roleName: 'Principal & Administration',
      badge: 'Full Administrative Authority',
      badgeColor: 'bg-[#17365D] text-white',
      icon: ShieldAlert,
      iconColor: 'text-[#17365D]',
      bgColor: 'bg-[#17365D]/5',
      borderColor: 'border-[#17365D]/20',
      description:
        'Full administrative access to manage institution settings, faculty allocations, admissions, fees, and academic records.',
      targetScope: 'System Configuration, Financial Auditing, Staff Management',
    },
    {
      id: 'teacher',
      path: '/login/teacher',
      title: 'Teacher Login',
      roleName: 'Faculty & Instructors',
      badge: 'Academic Scope',
      badgeColor: 'bg-[#245A81] text-white',
      icon: BookOpenCheck,
      iconColor: 'text-[#245A81]',
      bgColor: 'bg-[#245A81]/5',
      borderColor: 'border-[#245A81]/20',
      description:
        'Access strictly restricted to your assigned classes and subjects. Record student attendance, create homework assignments, and input exam grades.',
      targetScope: 'Assigned Classes & Subjects Only',
    },
    {
      id: 'student',
      path: '/login/student',
      title: 'Student Login',
      roleName: 'Enrolled Students',
      badge: 'View-Only Access',
      badgeColor: 'bg-[#3B82F6] text-white',
      icon: GraduationCap,
      iconColor: 'text-[#3B82F6]',
      bgColor: 'bg-[#3B82F6]/5',
      borderColor: 'border-[#3B82F6]/20',
      description:
        'View-only portal for enrolled students to inspect personal daily timetable, pending homework assignments, attendance rate, and exam report cards.',
      targetScope: 'Personal Academic Records (Read-Only)',
    },
    {
      id: 'parent',
      path: '/login/parent',
      title: 'Parent Login',
      roleName: 'Parents & Guardians',
      badge: 'Linked Children View',
      badgeColor: 'bg-[#059669] text-white',
      icon: HeartHandshake,
      iconColor: 'text-[#059669]',
      bgColor: 'bg-[#059669]/5',
      borderColor: 'border-[#059669]/20',
      description:
        'Dedicated view for parents to observe academic progress, attendance percentages, fee dues, invoices, and direct teacher communications.',
      targetScope: 'Linked Children Progress (Read-Only)',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex flex-col justify-between">
      {/* Top Header */}
      <header className="bg-white border-b border-[#E2E8F0] py-4 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Logo size="md" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#17365D] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#17365D] mb-3 shadow-sm">
            <Lock className="w-3.5 h-3.5 text-[#3B82F6]" /> Secure Gateway
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#17365D] tracking-tight mb-3">
            Select Your Access Portal
          </h1>
          <p className="text-sm sm:text-base text-[#64748B]">
            Sign in to your designated institutional workspace. Every portal enforces strict role-based permission boundaries.
          </p>
        </div>

        {/* 4 Login Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
          {portals.map((portal) => {
            const Icon = portal.icon;

            return (
              <Card
                key={portal.id}
                hoverEffect
                className="flex flex-col justify-between p-6 sm:p-7 border border-[#E2E8F0] bg-white transition-all cursor-pointer group"
                onClick={() => navigate(portal.path)}
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div
                      className={`w-12 h-12 rounded-xl ${portal.bgColor} ${portal.borderColor} border flex items-center justify-center ${portal.iconColor} group-hover:scale-105 transition-transform`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${portal.badgeColor}`}
                    >
                      {portal.id}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-[#1E293B] mb-1 group-hover:text-[#17365D] transition-colors">
                    {portal.title}
                  </h3>

                  <div className="text-xs font-semibold text-[#64748B] mb-3">
                    {portal.roleName}
                  </div>

                  <p className="text-sm text-[#64748B] leading-relaxed mb-6">
                    {portal.description}
                  </p>

                  <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] mb-6">
                    <div className="font-semibold text-[#1E293B] mb-0.5 text-[11px] uppercase tracking-wider">
                      Scope:
                    </div>
                    {portal.targetScope}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#F1F5F9]">
                  <Button
                    variant="primary"
                    size="md"
                    fullWidth
                    icon={ArrowRight}
                    iconPosition="right"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(portal.path);
                    }}
                  >
                    Continue
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-[#E2E8F0] py-4 px-4 text-center text-xs text-[#64748B]">
        School ERP Management System • Role Isolation & Authorization Gateway
      </footer>
    </div>
  );
}
