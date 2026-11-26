import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldX, ArrowRight, LogOut, Loader2 } from 'lucide-react';
import { useAuth, ROLE_DASHBOARDS } from '../context/AuthContext';
import Button from '../components/common/Button';

export default function ProtectedRoute({ children, allowedRoles = [], allowMustChangePassword = false }) {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center p-6 text-slate-700">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#17365D] animate-spin" />
          <p className="text-sm font-medium">Verifying institutional credentials...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    // Redirect to login preserving intended target
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Enforce forced first-login password change
  if (user.must_change_password && !allowMustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  // Check role authorization
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const userDashboard = ROLE_DASHBOARDS[user.role] || '/';

    return (
      <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-[#E2E8F0] p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center mx-auto mb-5">
            <ShieldX className="w-7 h-7" />
          </div>

          <h1 className="text-2xl font-bold text-[#1E293B] mb-2">
            Unauthorized Portal Access
          </h1>

          <p className="text-sm text-[#64748B] mb-6 leading-relaxed">
            Your account is assigned the role of{' '}
            <span className="font-semibold text-[#17365D] uppercase">{user.role}</span>.
            You do not have administrative authorization to view this workspace.
          </p>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] mb-6 text-left">
            <div className="font-semibold text-[#1E293B] mb-1">Enforced Security Boundary:</div>
            Strict role isolation is active. Teachers, Students, and Parents cannot cross role boundaries.
          </div>

          <div className="flex flex-col gap-3">
            <Link to={userDashboard}>
              <Button variant="primary" size="md" fullWidth icon={ArrowRight} iconPosition="right">
                Go to Your Authorized Dashboard
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              icon={LogOut}
              iconPosition="left"
              onClick={logout}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
