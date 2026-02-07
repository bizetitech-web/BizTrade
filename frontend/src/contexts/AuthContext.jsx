import React, { createContext, useState, useContext, useEffect, useRef } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('user');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Configure axios defaults and response interceptor
  const interceptorId = useRef(null);
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }

    // add response interceptor and keep its id so it can be ejected later
    interceptorId.current = axios.interceptors.response.use(
      response => response,
      async error => {
        const originalRequest = error.config;
        if (!originalRequest) return Promise.reject(error);

        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;
          try {
            const refreshToken = localStorage.getItem('refreshToken');
            const response = await axios.post('/api/auth/refresh', {
              refreshToken
            });

            const { accessToken } = response.data;
            localStorage.setItem('accessToken', accessToken);
            axios.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
            originalRequest.headers = originalRequest.headers || {};
            originalRequest.headers['Authorization'] = `Bearer ${accessToken}`;
            // Refresh cached user permissions if available
            try {
              if (typeof refreshUser === 'function') {
                await refreshUser();
              }
            } catch (e) {
              console.error('Failed to refresh user after token refresh', e);
            }

            return axios(originalRequest);
          } catch (refreshError) {
            logout();
            return Promise.reject(refreshError);
          }
        }
        return Promise.reject(error);
      }
    );

    return () => {
      // eject interceptor on unmount
      if (interceptorId.current !== null) {
        axios.interceptors.response.eject(interceptorId.current);
        interceptorId.current = null;
      }
    };
  }, []);

  // Listen for cross-tab storage changes and re-evaluate auth state
  useEffect(() => {
    const handleStorage = (e) => {
      try {
        if (e.key === 'user') {
          if (e.newValue) {
            const parsed = JSON.parse(e.newValue);
            setUser(parsed);
          } else {
            // user removed in another tab -> logout locally
            setUser(null);
          }
        }

        if (e.key === 'accessToken') {
          if (e.newValue) {
            // accessToken updated in another tab: refresh local user info
            refreshUser().catch(err => console.error('refreshUser failed on storage event', err));
          } else {
            // token removed elsewhere -> clear user
            setUser(null);
          }
        }
      } catch (err) {
        console.error('Error handling storage event', err);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // refresh user data from server and update cache
  const refreshUser = async () => {
    try {
      const response = await axios.get('/api/auth/me');
      const svcUser = response.data.user;
      const rolesResp = response.data.roles || [];
      const permsResp = response.data.permissions || [];
      const combined = {
        ...(svcUser || {}),
        roles: Array.isArray(rolesResp) ? rolesResp.map(r => (r && r.name) ? r.name : r) : [],
        permissions: Array.isArray(permsResp) ? permsResp.map(p => {
          if (p && p.module && p.action && p.resource_type) return `${p.module}.${p.action}.${p.resource_type}`;
          return p;
        }) : []
      };
      setUser(combined);
      localStorage.setItem('user', JSON.stringify(combined));
      return combined;
    } catch (err) {
      console.error('Failed to refresh user:', err);
      return null;
    }
  };

  const login = async (email, password) => {
    try {
      const response = await axios.post('/api/auth/login', {
        email,
        password
      });
      
      const { accessToken, refreshToken, user: svcUser, roles, permissions } = response.data;

      const combined = {
        ...(svcUser || {}),
        roles: Array.isArray(roles) ? roles.map(r => (r && r.name) ? r.name : r) : [],
        permissions: Array.isArray(permissions) ? permissions.map(p => (p && p.module && p.action && p.resource_type) ? `${p.module}.${p.action}.${p.resource_type}` : p) : []
      };

      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      localStorage.setItem('user', JSON.stringify(combined));

      axios.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;

      setUser(combined);
      // ensure we load fresh user info (roles/permissions) from server
      try {
        await refreshUser();
      } catch (e) {
        // ignore - we already set basic user info
      }
      return { success: true, data: response.data };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || 'Login failed'
      };
    }
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
    // eject interceptor to avoid stale handlers interfering with fresh login
    try {
      if (interceptorId.current !== null) {
        axios.interceptors.response.eject(interceptorId.current);
        interceptorId.current = null;
      }
    } catch (e) {
      console.warn('Failed to eject interceptor on logout', e);
    }
    // navigate to login page
    window.location.href = '/login';
  };

  const checkAuth = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setLoading(false);
        return;
      }

      // Try to refresh user from server to ensure permissions are up-to-date
      const response = await axios.get('/api/auth/me');
      const svcUser = response.data.user;
      const rolesResp = response.data.roles || [];
      const permsResp = response.data.permissions || [];
      const combined = {
        ...(svcUser || {}),
        roles: Array.isArray(rolesResp) ? rolesResp.map(r => (r && r.name) ? r.name : r) : [],
        permissions: Array.isArray(permsResp) ? permsResp.map(p => (p && p.module && p.action && p.resource_type) ? `${p.module}.${p.action}.${p.resource_type}` : p) : []
      };
      setUser(combined);
      localStorage.setItem('user', JSON.stringify(combined));
    } catch (error) {
      console.error('Auth check failed:', error);
      logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const value = {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user,
    refreshUser
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};