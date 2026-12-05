import { create } from 'zustand';
import { APP_CONFIG } from '@/utils/constants';

export interface AuthUser {
  name: string;
  email: string;
  role: string;
}

const STORAGE_KEY = 'triageguard_auth_session';

function loadPersistedSession(): { isAuthenticated: boolean; user: AuthUser | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { isAuthenticated: false, user: null };
    const parsed = JSON.parse(raw) as { isAuthenticated?: boolean; user?: AuthUser | null };
    if (parsed.isAuthenticated && parsed.user) {
      return { isAuthenticated: true, user: parsed.user };
    }
  } catch {
    // Ignore storage read errors
  }
  return { isAuthenticated: false, user: null };
}

interface AuthStoreState {
  isAuthenticated: boolean;
  user: AuthUser | null;
  login: (email: string, name?: string) => void;
  demoLogin: () => void;
  logout: () => void;
}

const initial = typeof window !== 'undefined' ? loadPersistedSession() : { isAuthenticated: false, user: null };

export const useAuthStore = create<AuthStoreState>((set) => ({
  isAuthenticated: initial.isAuthenticated,
  user: initial.user,

  login: (email, name) => {
    const trimmedEmail = email.trim() || APP_CONFIG.analyst.email;
    const derivedName =
      name?.trim() ||
      trimmedEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()) ||
      APP_CONFIG.analyst.name;

    const user: AuthUser = {
      name: derivedName,
      email: trimmedEmail,
      role: APP_CONFIG.analyst.role,
    };

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ isAuthenticated: true, user }));
    } catch {
      // Ignore storage write errors
    }

    set({ isAuthenticated: true, user });
  },

  demoLogin: () => {
    const user: AuthUser = {
      name: APP_CONFIG.analyst.name,
      email: APP_CONFIG.analyst.email,
      role: APP_CONFIG.analyst.role,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ isAuthenticated: true, user }));
    } catch {
      // Ignore storage write errors
    }
    set({ isAuthenticated: true, user });
  },

  logout: () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage remove errors
    }
    set({ isAuthenticated: false, user: null });
  },
}));
