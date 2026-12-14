import { create } from "zustand";
import { apiFetch, bindTokenGetter } from "@/lib/api";
import type { AuthResponse, FullProfile, User } from "@/types/api";

const TOKEN_KEY = "manit_connect_token";

interface WorkExperiencePayload {
  company: string;
  role: string;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
}

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  passoutYear: number;
  bio?: string | null;
  workExperience?: WorkExperiencePayload[];
}

interface AuthState {
  user: User | null;
  profile: FullProfile | null;
  token: string | null;
  initialized: boolean;
  isUpdatingAnonymity: boolean;
  fetchMe: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  toggleAnonymity: () => Promise<void>;
  setProfile: (profile: FullProfile) => void;
}

const storedToken = typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  token: storedToken,
  initialized: false,
  isUpdatingAnonymity: false,

  fetchMe: async () => {
    try {
      const data = await apiFetch<FullProfile>("/auth/me");
      set({ user: data.user, profile: data, initialized: true });
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      set({ user: null, profile: null, token: null, initialized: true });
    }
  },

  login: async (email, password) => {
    const res = await apiFetch<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem(TOKEN_KEY, res.token);
    set({ token: res.token, user: res.user, initialized: true });
    await get().fetchMe();
  },

  register: async (input) => {
    const res = await apiFetch<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
    localStorage.setItem(TOKEN_KEY, res.token);
    set({ token: res.token, user: res.user, initialized: true });
    await get().fetchMe();
  },

  logout: async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      set({ user: null, profile: null, token: null, initialized: true });
    }
  },

  toggleAnonymity: async () => {
    const { user, isUpdatingAnonymity } = get();
    if (!user || isUpdatingAnonymity) return;

    set({ isUpdatingAnonymity: true });
    try {
      const updated = await apiFetch<FullProfile>("/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: user.name,
          bio: user.bio,
          passoutYear: user.passoutYear,
          isAnonymous: !user.isAnonymous,
        }),
      });
      set({ user: updated.user, profile: updated });
    } finally {
      set({ isUpdatingAnonymity: false });
    }
  },

  setProfile: (profile) => set({ profile, user: profile.user }),
}));

bindTokenGetter(() => useAuthStore.getState().token);
