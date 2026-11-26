import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { Layers, ArrowLeft } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import { useAuth, ROLE_DASHBOARDS } from '../../context/AuthContext';

export default function ModulePlaceholder() {
  const { module } = useParams();
  const { role } = useAuth();

  const formattedTitle = module
    ? module
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
    : 'Module';

  const dashboardPath = ROLE_DASHBOARDS[role] || '/';

  return (
    <DashboardLayout>
      <PageHeader
        title={formattedTitle}
        subtitle="This operational module is staged for upcoming implementation phases."
        breadcrumbs={[{ label: role ? role.charAt(0) + role.slice(1).toLowerCase() : 'Portal' }, { label: formattedTitle }]}
      />

      <Card className="p-12 text-center border border-[#E2E8F0] max-w-xl mx-auto my-8">
        <div className="w-16 h-16 rounded-2xl bg-[#17365D]/5 text-[#17365D] flex items-center justify-center mx-auto mb-5">
          <Layers className="w-8 h-8" />
        </div>

        <h2 className="text-xl font-bold text-[#1E293B] mb-2">{formattedTitle} Management</h2>
        <p className="text-xs sm:text-sm text-[#64748B] mb-6 leading-relaxed">
          The complete data models for {formattedTitle} have been defined in Django (PostgreSQL). Detailed CRUD workflows, batch operations, and reporting views will be connected in subsequent phase milestones.
        </p>

        <Link to={dashboardPath}>
          <Button variant="primary" size="md" icon={ArrowLeft} iconPosition="left">
            Return to Dashboard
          </Button>
        </Link>
      </Card>
    </DashboardLayout>
  );
}
