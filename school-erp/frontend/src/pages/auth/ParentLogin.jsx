import React from 'react';
import { HeartHandshake } from 'lucide-react';
import RoleLoginCard from '../../components/auth/RoleLoginCard';

export default function ParentLogin() {
  return (
    <RoleLoginCard
      role="PARENT"
      title="Parent Login"
      subtitle="Guardian portal to observe linked children's progress, fees, and attendance."
      badge="Linked Children View"
      badgeColor="bg-[#059669] text-white"
      icon={HeartHandshake}
      iconColor="text-[#059669]"
      bgColor="bg-[#059669]/10"
      usernamePlaceholder="parent.email@example.com"
      helperText="Secured access limited strictly to your officially registered ward(s)."
    />
  );
}
