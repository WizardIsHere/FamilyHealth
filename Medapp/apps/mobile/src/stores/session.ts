import { create } from "zustand";
import { storage } from "../storage";

type SessionUser = { id: string; email: string; name: string };

type SessionState = {
  hydrated: boolean;
  user: SessionUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  memberMode: boolean;
  hydrate: () => Promise<void>;
  signIn: (tokens: { accessToken: string; refreshToken: string; user: SessionUser }) => Promise<void>;
  setTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  setMemberMode: (on: boolean) => void;
  signOut: () => Promise<void>;
};

const KEY = "familyhealth.session";

export const useSession = create<SessionState>((set, get) => ({
  hydrated: false,
  user: null,
  accessToken: null,
  refreshToken: null,
  memberMode: false,

  hydrate: async () => {
    try {
      const raw = await storage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        set({ user: saved.user, accessToken: saved.accessToken, refreshToken: saved.refreshToken });
      }
    } catch {
      // corrupted or inaccessible storage — proceed logged out
    } finally {
      set({ hydrated: true });
    }
  },

  signIn: async ({ accessToken, refreshToken, user }) => {
    set({ user, accessToken, refreshToken });
    await storage.setItem(KEY, JSON.stringify({ user, accessToken, refreshToken }));
  },

  setTokens: async (accessToken, refreshToken) => {
    set({ accessToken, refreshToken });
    const { user } = get();
    await storage.setItem(KEY, JSON.stringify({ user, accessToken, refreshToken }));
  },

  setMemberMode: (on) => set({ memberMode: on }),

  signOut: async () => {
    set({ user: null, accessToken: null, refreshToken: null, memberMode: false });
    await storage.deleteItem(KEY);
  },
}));
