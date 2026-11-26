import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldAlert,
  BookOpenCheck,
  GraduationCap,
  HeartHandshake,
  ArrowRight,
  Lock,
} from 'lucide-react';
import Card from '../common/Card';
import Button from '../common/Button';

export default function PortalCards() {
  const portals = [
    {
      role: 'principal',
      title: 'Principal Portal',
      badge: 'Full Administration',
      badgeColor: 'bg-[#17365D] text-white',
      icon: ShieldAlert,
      description:
        'System-wide administrative authority. Oversee admissions, manage faculty appointments, audit fee ledgers, and evaluate institution analytics.',
      highlights: ['Full Institutional Authority', 'Financial Auditing', 'Staff Management'],
    },
    {
      role: 'teacher',
      title: 'Teacher Portal',
      badge: 'Academic Scope',
      badgeColor: 'bg-[#245A81] text-white',
      icon: BookOpenCheck,
      description:
        'Access strictly restricted to assigned classes and subjects. Record student attendance, create homework assignments, and submit exam marks.',
      highlights: ['Assigned Classes Only', 'Attendance Entry', 'Homework & Grading'],
    },
    {
      role: 'student',
      title: 'Student Portal',
      badge: 'View-Only Access',
      badgeColor: 'bg-[#3B82F6] text-white',
      icon: GraduationCap,
      description:
        'Personalized view-only dashboard for students. Track personal attendance rates, view timetable schedules, inspect homework, and check results.',
      highlights: ['Personal Records Only', 'Timetable Schedule', 'Report Cards'],
    },
    {
      role: 'parent',
      title: 'Parent Portal',
      badge: 'Linked Children',
      badgeColor: 'bg-[#059669] text-white',
      icon: HeartHandshake,
      description:
        'Secured portal for guardians to observe linked wards. Review academic progress, verify attendance records, pay fee dues, and connect with faculty.',
      highlights: ['Linked Wards Only', 'Fee Invoicing', 'Direct Teacher Contact'],
    },
  ];

  return (
    <section id="portals" className="py-20 md:py-28 bg-[#F5F7FB] border-t border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#17365D] mb-4">
            Role-Based Access
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#17365D] tracking-tight mb-4">
            Four Dedicated Role Portals
          </h2>
          <p className="text-base sm:text-lg text-[#64748B] leading-relaxed">
            Every user is isolated into an authorized workspace designed specifically for their role, upholding strict security and privacy standards.
          </p>
        </div>

        {/* Portals Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {portals.map((portal) => {
            const Icon = portal.icon;
            return (
              <Card
                key={portal.role}
                hoverEffect
                className="flex flex-col justify-between p-6 sm:p-7 border border-[#E2E8F0] bg-white group"
              >
                <div>
                  {/* Top Bar with Badge */}
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-xl bg-[#17365D]/5 border border-[#17365D]/10 flex items-center justify-center text-[#17365D] group-hover:bg-[#17365D] group-hover:text-white transition-colors duration-200">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${portal.badgeColor}`}
                    >
                      {portal.badge}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-[#1E293B] mb-2.5 group-hover:text-[#17365D] transition-colors">
                    {portal.title}
                  </h3>

                  <p className="text-sm text-[#64748B] leading-relaxed mb-6">
                    {portal.description}
                  </p>

                  <div className="space-y-2 mb-6">
                    {portal.highlights.map((highlight) => (
                      <div
                        key={highlight}
                        className="flex items-center gap-2 text-xs font-medium text-[#475569]"
                      >
                        <Lock className="w-3.5 h-3.5 text-[#3B82F6]" />
                        <span>{highlight}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-5 border-t border-[#F1F5F9]">
                  <Link to={`/login?role=${portal.role}`}>
                    <Button
                      variant="primary"
                      size="md"
                      fullWidth
                      icon={ArrowRight}
                      iconPosition="right"
                      className="group-hover:bg-[#245A81]"
                    >
                      Login as {portal.title.split(' ')[0]}
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
