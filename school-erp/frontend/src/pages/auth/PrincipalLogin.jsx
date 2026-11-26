import React from 'react';
import { ShieldAlert } from 'lucide-react';
import RoleLoginCard from '../../components/auth/RoleLoginCard';

export default function PrincipalLogin() {
  return (
    <RoleLoginCard
      role="PRINCIPAL"
      title="Principal Login"
      subtitle="Central executive administration and institutional governance portal."
      badge="Full Administration"
      badgeColor="bg-[#17365D] text-white"
      icon={ShieldAlert}
      iconColor="text-[#17365D]"
      bgColor="bg-[#17365D]/10"
      usernamePlaceholder="admin@school.edu or username"
      helperText="Authorized access for School Principal, Vice-Principals, and Senior Executive Staff only."
    />
  );
}
