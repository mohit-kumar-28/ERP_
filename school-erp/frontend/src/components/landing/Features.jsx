import React from 'react';
import {
  GraduationCap,
  Users,
  CalendarCheck,
  Table2,
  BookOpen,
  CreditCard,
  Award,
  MessagesSquare,
  Bus,
  Calendar,
  Check,
} from 'lucide-react';
import Card from '../common/Card';

export default function Features() {
  const features = [
    {
      title: 'Student Management',
      icon: GraduationCap,
      description:
        'Complete lifecycle management from enrollment to alumni tracking, profile archives, and classroom division.',
      tags: ['Admissions', 'Profiles', 'ID Cards'],
    },
    {
      title: 'Teacher Management',
      icon: Users,
      description:
        'Faculty profiles, subject allocations, workload monitoring, and class teacher designations with strict access scopes.',
      tags: ['Workload', 'Assignments', 'Staff Ledger'],
    },
    {
      title: 'Attendance Tracking',
      icon: CalendarCheck,
      description:
        'Daily period and class attendance recording with automated alerts for absentees and monthly aggregate reports.',
      tags: ['Real-time', 'SMS Alerts', 'Reports'],
    },
    {
      title: 'Timetable Management',
      icon: Table2,
      description:
        'Dynamic conflict-free timetable scheduling across classrooms, faculty availability, and laboratory periods.',
      tags: ['Scheduler', 'Conflict Matrix', 'Rooms'],
    },
    {
      title: 'Homework Management',
      icon: BookOpen,
      description:
        'Digital homework publishing, attachment uploads, submission tracking, and evaluation status for every subject.',
      tags: ['Deadlines', 'Submissions', 'Grading'],
    },
    {
      title: 'Fee Management',
      icon: CreditCard,
      description:
        'Configurable fee structures, automated invoice generation, payment reconciliations, and due reminder notices.',
      tags: ['Invoicing', 'Receipts', 'Auditing'],
    },
    {
      title: 'Examination & Results',
      icon: Award,
      description:
        'Exam term scheduling, grade scale definitions, subject-wise marks entry, and printable report card generation.',
      tags: ['Term Exams', 'Mark Sheets', 'GPA/CGPA'],
    },
    {
      title: 'Parent Communication',
      icon: MessagesSquare,
      description:
        'Direct, encrypted messaging channel connecting parents with designated teachers regarding ward development.',
      tags: ['Direct Chat', 'Notices', 'Feedback'],
    },
    {
      title: 'Transport Management',
      icon: Bus,
      description:
        'Vehicle fleet records, route allocations, driver contacts, and designated student boarding pickup stops.',
      tags: ['Bus Routes', 'Stops', 'Driver Info'],
    },
    {
      title: 'Event Calendar',
      icon: Calendar,
      description:
        'School-wide academic calendar for holidays, examination weeks, sports meets, and parent-teacher conferences.',
      tags: ['Holidays', 'Activities', 'Reminders'],
    },
  ];

  return (
    <section id="features" className="py-20 md:py-28 bg-white border-t border-[#E2E8F0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F5F7FB] border border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#17365D] mb-4">
            Integrated Academic Operations
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#17365D] tracking-tight mb-4">
            Built for Complete Institutional Excellence
          </h2>
          <p className="text-base sm:text-lg text-[#64748B] leading-relaxed">
            Ten specialized modules designed to replace disjointed spreadsheets and fragmented software with a single reliable source of truth.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                hoverEffect
                className="flex flex-col justify-between group p-6 sm:p-7 border border-[#E2E8F0]"
              >
                <div>
                  <div className="w-12 h-12 rounded-xl bg-[#F5F7FB] border border-[#E2E8F0] flex items-center justify-center text-[#17365D] mb-5 group-hover:bg-[#17365D] group-hover:text-white transition-colors duration-200">
                    <Icon className="w-6 h-6 transition-transform group-hover:scale-110" />
                  </div>

                  <h3 className="text-lg font-bold text-[#1E293B] mb-2.5 group-hover:text-[#17365D] transition-colors">
                    {feature.title}
                  </h3>

                  <p className="text-sm text-[#64748B] leading-relaxed mb-6">
                    {feature.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#F1F5F9] flex flex-wrap gap-1.5">
                  {feature.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
