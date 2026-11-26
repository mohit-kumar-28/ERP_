import React from 'react';
import { BookOpenCheck } from 'lucide-react';
import RoleLoginCard from '../../components/auth/RoleLoginCard';

export default function TeacherLogin() {
  return (
    <RoleLoginCard
      role="TEACHER"
      title="Teacher Login"
      subtitle="Academic instruction workspace for attendance, grading, and curriculum."
      badge="Academic Scope"
      badgeColor="bg-[#245A81] text-white"
      icon={BookOpenCheck}
      iconColor="text-[#245A81]"
      bgColor="bg-[#245A81]/10"
      usernamePlaceholder="teacher.name@school.edu"
      helperText="Access is strictly restricted to assigned classes and subjects."
    />
  );
}
