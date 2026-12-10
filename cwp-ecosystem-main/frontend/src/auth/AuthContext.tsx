
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

type AuthUser = {
  id: string;
  username: string;
  email: string;
  role: string;
  is_chief_admin: boolean;
  email_verified: boolean;
};

type AuthContextType = {
  user: AuthUser | null;
  loading: boolean;
  login: (loginId: string, password: string, remember?: boolean) => Promise<AuthUser>;
  logout: () => Promise<void>;
  isRecruiter: boolean;
  refreshUser: () => Promise<void>;
};

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const C = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(C);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}

async function getCsrfToken(): Promise<string> {
  const response = await fetch(`${API_BASE}/api/csrf-token`, {
    credentials: 'include',
  });

  if (!response.ok) {
    throw new Error('Could not obtain security token');
  }

  const data = await response.json();

  if (!data.csrfToken) {
    throw new Error('Security token missing');
  }

  return data.csrfToken;
}

async function postWithCsrf(path: string, body?: unknown) {
  const csrfToken = await getCsrfToken();

  return fetch(`${API_BASE}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken,
    },
    body: JSON.stringify(body ?? {}),
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    try {
      const response = await fetch(`${API_BASE}/api/auth/me`, {
        credentials: 'include',
      });

      if (!response.ok) {
        setUser(null);
        return;
      }

      setUser(await response.json());
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshUser();
  }, []);

  async function login(
    loginId: string,
    password: string,
    remember = false
  ): Promise<AuthUser> {
    const response = await postWithCsrf('/api/auth/login', {
      login: loginId,
      password,
      remember,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Login failed');
    }

    setUser(data);
    return data;
  }

  async function logout() {
    const response = await postWithCsrf('/api/auth/logout');

    if (!response.ok) {
      throw new Error('Logout failed. Please try again.');
    }

    setUser(null);
  }

  return (
    <C.Provider
      value={{
        user,
        loading,
        login,
        logout,
        isRecruiter: user?.role === 'recruiter',
        refreshUser,
      }}
    >
      {children}
    </C.Provider>
  );
}
