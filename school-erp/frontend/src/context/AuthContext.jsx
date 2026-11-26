import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { tokenStorage } from '../services/api';

const AuthContext = createContext(null);

export const ROLE_DASHBOARDS = {
  PRINCIPAL: '/principal/dashboard',
  TEACHER: '/teacher/dashboard',
  STUDENT: '/student/dashboard',
  PARENT: '/parent/dashboard',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore authenticated session on page load
  const restoreSession = useCallback(async () => {
    const accessToken = tokenStorage.getAccessToken();
    const refreshToken = tokenStorage.getRefreshToken() || sessionStorage.getItem('school_erp_refresh_token');

    if (!accessToken && !refreshToken) {
      setLoading(false);
      return;
    }

    try {
      const response = await api.get('/auth/me/');
      setUser(response.data);
    } catch (err) {
      // Interceptor will attempt refresh; if both fail, clear state
      tokenStorage.clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();

    // Listen for session expiry from axios interceptor
    const handleSessionExpired = () => {
      setUser(null);
    };

    window.addEventListener('auth:session_expired', handleSessionExpired);
    return () => window.removeEventListener('auth:session_expired', handleSessionExpired);
  }, [restoreSession]);

  /**
   * Universal Login handler for all portals.
   */
  const login = async ({ username, password, portalRole = null, rememberMe = false }) => {
    try {
      const response = await api.post('/auth/login/', {
        username,
        password,
        portal_role: portalRole,
      });

      const { access, refresh, user: authenticatedUser } = response.data;
      tokenStorage.setTokens(access, refresh, rememberMe);
      setUser(authenticatedUser);

      const targetDashboard = authenticatedUser.must_change_password
        ? '/change-password'
        : (ROLE_DASHBOARDS[authenticatedUser.role] || '/');
      return { success: true, user: authenticatedUser, redirectUrl: targetDashboard };
    } catch (error) {
      const errorMsg =
        error.response?.data?.detail ||
        error.response?.data?.non_field_errors?.[0] ||
        'Authentication failed. Please check your credentials.';
      return { success: false, error: errorMsg };
    }
  };

  /**
   * Session Termination
   */
  const logout = async () => {
    const refreshToken =
      tokenStorage.getRefreshToken() || sessionStorage.getItem('school_erp_refresh_token');

    try {
      if (refreshToken) {
        await api.post('/auth/logout/', { refresh: refreshToken });
      }
    } catch (err) {
      // Proceed with client logout even if API call fails
    } finally {
      tokenStorage.clearTokens();
      setUser(null);
    }
  };

  const updateSessionAfterPasswordChange = (access, refresh, updatedUser) => {
    const rememberMe = Boolean(localStorage.getItem('school_erp_refresh_token'));
    tokenStorage.setTokens(access, refresh, rememberMe);
    if (updatedUser) {
      setUser(updatedUser);
    }
  };

  const value = {
    user,
    role: user?.role || null,
    isAuthenticated: !!user,
    loading,
    login,
    logout,
    restoreSession,
    updateSessionAfterPasswordChange,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
