import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api from '../lib/api';

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  subscriptionTier: string;
  emailVerified?: boolean;
}

export interface SignupResult {
  user?: User;
  requiresOtpVerification?: boolean;
  email?: string;
  message?: string;
  expiresInMinutes?: number;
  _devOtp?: string;
}

export interface ResendOtpResult {
  message: string;
  expiresInMinutes?: number;
  _devOtp?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (email: string, password: string, name: string) => Promise<SignupResult>;
  verifySignupOtp: (email: string, otp: string) => Promise<User>;
  resendSignupOtp: (email: string) => Promise<ResendOtpResult>;
  loginWithGoogle: (credential: string) => Promise<User>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const accessToken = localStorage.getItem('accessToken');

    if (storedUser && accessToken) {
      try {
        const parsed = JSON.parse(storedUser);
        if (typeof parsed?.role === 'string' && parsed.role.trim().toUpperCase() === 'INFLUENCER') {
          localStorage.removeItem('user');
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
        } else {
          setUser(parsed);
        }
      } catch (error) {
        console.error('Failed to parse stored user:', error);
        localStorage.removeItem('user');
      }
    }

    setLoading(false);
  }, []);

  const persistSession = (userData: User, accessToken: string, refreshToken: string): User => {
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    setUser(userData);
    return userData;
  };

  const login = async (email: string, password: string): Promise<User> => {
    const response = await api.post('/api/auth/login', { email, password });
    const { user: userData, accessToken, refreshToken } = response.data;
    return persistSession(userData, accessToken, refreshToken);
  };

  const signup = async (email: string, password: string, name: string): Promise<SignupResult> => {
    const response = await api.post('/api/auth/signup', { email, password, name });
    const data = response.data;

    if (data.requiresOtpVerification || !data.accessToken) {
      return {
        requiresOtpVerification: true,
        email: data.email || email.toLowerCase(),
        message: data.message,
        expiresInMinutes: data.expiresInMinutes,
        _devOtp: data._devOtp,
      };
    }

    const userData = persistSession(data.user, data.accessToken, data.refreshToken);
    return { user: userData, requiresOtpVerification: false };
  };

  const verifySignupOtp = async (email: string, otp: string): Promise<User> => {
    const response = await api.post('/api/auth/verify-signup-otp', { email, otp });
    const { user: userData, accessToken, refreshToken } = response.data;
    return persistSession(userData, accessToken, refreshToken);
  };

  const resendSignupOtp = async (email: string): Promise<ResendOtpResult> => {
    const response = await api.post('/api/auth/resend-signup-otp', { email });
    return response.data;
  };

  const loginWithGoogle = async (credential: string): Promise<User> => {
    const response = await api.post('/api/auth/google', { credential });
    const { user: userData, accessToken, refreshToken } = response.data;
    return persistSession(userData, accessToken, refreshToken);
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (error) {
      console.error('Logout API call failed:', error);
    } finally {
      localStorage.removeItem('user');
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      setUser(null);
    }
  };

  const value = {
    user,
    loading,
    login,
    signup,
    verifySignupOtp,
    resendSignupOtp,
    loginWithGoogle,
    logout,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
