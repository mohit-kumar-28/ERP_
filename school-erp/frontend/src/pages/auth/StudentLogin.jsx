import React from 'react';
import { GraduationCap } from 'lucide-react';
import RoleLoginCard from '../../components/auth/RoleLoginCard';

export default function StudentLogin() {
  return (
    <RoleLoginCard
      role="STUDENT"
      title="Student Login"
      subtitle="View-only academic portal for timetable, homework, and report cards."
      badge="View-Only Access"
      badgeColor="bg-[#3B82F6] text-white"
      icon={GraduationCap}
      iconColor="text-[#3B82F6]"
      bgColor="bg-[#3B82F6]/10"
      usernamePlaceholder="STU-2026-001 or student email"
      helperText="Use your student admission number or registered student email."
    />
  );
}
