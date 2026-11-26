import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  User,
  KeyRound,
  AlertCircle,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import Logo from '../common/Logo';
import Button from '../common/Button';
import Input from '../common/Input';
import { useAuth } from '../../context/AuthContext';

export default function RoleLoginCard({
  role,
  title,
  subtitle,
  badge,
  badgeColor,
  icon: Icon,
  iconColor,
  bgColor,
  usernamePlaceholder = 'Username or email',
  helperText,
}) {
  const { login, isAuthenticated, role: userRole } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const validate = () => {
    const errors = {};
    if (!username.trim()) {
      errors.username = 'Username or email is required.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!validate()) {
      return;
    }

    setLoading(true);
    const result = await login({
      username: username.trim(),
      password,
      portalRole: role,
      rememberMe,
    });
    setLoading(false);

    if (result.success) {
      navigate(result.redirectUrl, { replace: true });
    } else {
      setErrorMessage(result.error);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex flex-col justify-between">
      {/* Top Bar */}
      <header className="bg-white border-b border-[#E2E8F0] py-4 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Logo size="md" />
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#17365D] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>All Portals</span>
          </Link>
        </div>
      </header>

      {/* Main Login Container */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 my-8">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-[#E2E8F0] overflow-hidden">
          {/* Header Card */}
          <div className="bg-[#17365D] text-white p-7 relative">
            <div className="flex items-center justify-between mb-4">
              <div className={`w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-white shadow-inner`}>
                <Icon className="w-6 h-6" />
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${badgeColor}`}>
                {badge}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <p className="text-xs text-white/70 mt-1 leading-relaxed">{subtitle}</p>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="p-7 space-y-5">
            {/* Server Error Alert */}
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/20 text-xs text-[#DC2626] flex items-start gap-2.5 font-medium animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex-1 leading-snug">{errorMessage}</div>
              </div>
            )}

            {/* Username / Email Field */}
            <Input
              label="Username or Institutional Email"
              id="auth-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) setFieldErrors({ ...fieldErrors, username: null });
              }}
              placeholder={usernamePlaceholder}
              icon={User}
              error={fieldErrors.username}
              disabled={loading}
              required
            />

            {/* Password Field with Show/Hide toggle */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="text-xs font-semibold uppercase tracking-wider text-[#1E293B]"
                >
                  Password <span className="text-[#DC2626]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-xs text-[#64748B] hover:text-[#17365D] flex items-center gap-1 focus:outline-none"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" /> <span>Show</span>
                    </>
                  )}
                </button>
              </div>

              <div className="relative flex items-center">
                <div className="absolute left-3.5 text-[#64748B] pointer-events-none">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: null });
                  }}
                  placeholder="••••••••••••"
                  disabled={loading}
                  required
                  className={`
                    w-full rounded-xl text-sm transition-all duration-150
                    border bg-white text-[#1E293B] placeholder:text-[#94A3B8]
                    pl-10 pr-3.5 py-2.5 outline-none
                    ${fieldErrors.password ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/20' : 'border-[#E2E8F0] focus:border-[#17365D] focus:ring-2 focus:ring-[#17365D]/15'}
                    disabled:bg-[#F8FAFC] disabled:cursor-not-allowed
                  `}
                />
              </div>
              {fieldErrors.password && (
                <p className="text-xs text-[#DC2626] font-medium mt-0.5">{fieldErrors.password}</p>
              )}
            </div>

            {/* Remember Me Option */}
            <div className="flex items-center justify-between text-xs text-[#64748B] pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[#E2E8F0] text-[#17365D] focus:ring-[#17365D]"
                />
                <span className="font-medium text-[#475569]">Remember session</span>
              </label>
              <Link to="/contact" className="text-[#3B82F6] hover:underline">
                Forgot password?
              </Link>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={loading}
                icon={loading ? Loader2 : ArrowRight}
                iconPosition="right"
                className={loading ? 'animate-pulse' : ''}
              >
                {loading ? 'Authenticating...' : `Sign in to ${title.split(' ')[0]} Portal`}
              </Button>
            </div>

            {/* Helper Notice */}
            {helperText && (
              <p className="text-[11px] text-[#64748B] text-center pt-2 border-t border-[#F1F5F9]">
                {helperText}
              </p>
            )}
          </form>

          {/* Role Switcher Footer */}
          <div className="bg-[#F8FAFC] px-7 py-4 border-t border-[#E2E8F0] text-center text-xs text-[#64748B]">
            Need a different access level?{' '}
            <Link to="/login" className="font-semibold text-[#17365D] hover:underline">
              Switch Portal
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-[#E2E8F0] py-4 px-4 text-center text-xs text-[#64748B]">
        School ERP Management System • Role Isolation & Security Gateway
      </footer>
    </div>
  );
}
