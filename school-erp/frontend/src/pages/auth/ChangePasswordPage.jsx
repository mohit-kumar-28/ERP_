import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldAlert, CheckCircle2, LogOut } from 'lucide-react';
import api from '../../services/api';
import { useAuth, ROLE_DASHBOARDS } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';

export default function ChangePasswordPage() {
  const { user, updateSessionAfterPasswordChange, logout } = useAuth();
  const navigate = useNavigate();
  const isForced = Boolean(user?.must_change_password);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        new_password: newPassword,
        confirm_password: confirmPassword,
      };
      if (!isForced) {
        payload.old_password = oldPassword;
      }

      const res = await api.post('/auth/change-password/', payload);
      const { access, refresh, user: updatedUser } = res.data;
      updateSessionAfterPasswordChange(access, refresh, updatedUser);
      setSuccess('Password updated successfully. Redirecting to your dashboard...');

      const target = ROLE_DASHBOARDS[updatedUser?.role || user?.role] || '/';
      setTimeout(() => navigate(target, { replace: true }), 800);
    } catch (err) {
      const d = err.response?.data;
      const msg =
        d?.old_password?.[0] ||
        d?.new_password?.[0] ||
        d?.confirm_password?.[0] ||
        d?.detail ||
        Object.values(d || {}).flat().join(' ') ||
        'Failed to update password.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-6 sm:p-8 border border-[#E2E8F0] shadow-lg">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-[#17365D] text-white flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#17365D]">
              {isForced ? 'Set Your New Password' : 'Change Password'}
            </h1>
            <p className="text-xs text-[#64748B]">
              Signed in as <span className="font-bold text-[#1E293B]">{user?.username}</span> ({user?.role})
            </p>
          </div>
        </div>

        {isForced && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>First-Login Security Requirement:</strong> Your account requires a password update before you can access your portal.
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {!isForced && (
            <div>
              <label className="block font-bold text-[#1E293B] mb-1">Current Password *</label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-[#245A81]"
              />
            </div>
          )}

          <div>
            <label className="block font-bold text-[#1E293B] mb-1">New Password *</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters, mix of letters & numbers"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-[#245A81]"
            />
          </div>

          <div>
            <label className="block font-bold text-[#1E293B] mb-1">Confirm New Password *</label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] focus:outline-none focus:border-[#245A81]"
            />
          </div>

          <Button type="submit" variant="primary" size="md" fullWidth disabled={submitting}>
            {submitting ? 'Updating Password...' : 'Update Password & Continue'}
          </Button>
        </form>

        <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex justify-between items-center text-xs">
          {!isForced ? (
            <button
              type="button"
              onClick={() => navigate(ROLE_DASHBOARDS[user?.role] || '/')}
              className="text-[#245A81] font-semibold hover:underline cursor-pointer"
            >
              Back to Dashboard
            </button>
          ) : (
            <span className="text-[#64748B]">Mandatory security step</span>
          )}
          <button
            type="button"
            onClick={logout}
            className="text-red-600 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </Card>
    </div>
  );
}
