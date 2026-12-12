import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import API from '../services/api';

const TOKEN_KEY = 'flowup_platform_token';
const USER_KEY = 'flowup_platform_user';

interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: PlatformUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PlatformUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore user from localStorage on mount
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    const saved = localStorage.getItem(USER_KEY);
    if (token && saved) {
      try {
        // Validate the JWT itself before trusting the cached profile.
        // A malformed token, a missing exp claim, or an expired session
        // clears BOTH keys so no stale platform session is restored.
        const parts = token.split('.');
        if (parts.length !== 3) throw new Error('malformed');
        const payload = JSON.parse(atob(parts[1]));
        if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
          throw new Error('missing exp');
        }
        if (payload.exp * 1000 <= Date.now()) throw new Error('expired');

        const parsed = JSON.parse(saved) as PlatformUser;
        if (parsed.role === 'SUPER_ADMIN') {
          setUser(parsed);
        } else {
          // Not a SUPER_ADMIN — clear
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(USER_KEY);
        }
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }
    }
    setIsLoading(false);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await API.post('/auth/login', { email, password });
      const { token, admin } = res.data;

      // Only allow SUPER_ADMIN access
      if (admin.role !== 'SUPER_ADMIN') {
        return { success: false, error: 'Platform access denied — SUPER_ADMIN role required.' };
      }

      const platformUser: PlatformUser = {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      };

      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(platformUser));
      setUser(platformUser);

      return { success: true };
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Login failed';
      return { success: false, error: msg };
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
