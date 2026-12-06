import { create } from "zustand";
import { storage } from "../storage";
import { BASE_URL } from "../config";

type SessionUser = { id: string; email: string; name: string };

type SessionState = {
  hydrated: boolean;
  user: SessionUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  memberMode: boolean;
  memberModeId: string | null;
  hydrate: () => Promise<void>;
  signIn: (tokens: { accessToken: string; refreshToken: string; user: SessionUser }) => Promise<void>;
  setTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  setMemberMode: (on: boolean, memberId?: string | null) => void;
  signOut: () => Promise<void>;
};

const KEY = "familyhealth.session";

export const useSession = create<SessionState>((set, get) => ({
  hydrated: false,
  user: null,
  accessToken: null,
  refreshToken: null,
  memberMode: false,
  memberModeId: null,

  hydrate: async () => {
    try {
      const raw = await storage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        set({
          user: saved.user,
          accessToken: saved.accessToken,
          refreshToken: saved.refreshToken,
          memberMode: !!saved.memberMode,
          memberModeId: saved.memberModeId ?? null,
        });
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
    const { user, memberMode, memberModeId } = get();
    await storage.setItem(KEY, JSON.stringify({ user, accessToken, refreshToken, memberMode, memberModeId }));
  },

  setMemberMode: (on, memberId = null) => {
    set({ memberMode: on, memberModeId: on ? memberId : null });
    const { user, accessToken, refreshToken } = get();
    storage
      .setItem(KEY, JSON.stringify({ user, accessToken, refreshToken, memberMode: on, memberModeId: on ? memberId : null }))
      .catch(() => {});
  },

  signOut: async () => {
    // Revoke the refresh token server-side (best effort; local sign-out always proceeds).
    const { refreshToken } = get();
    if (refreshToken) {
      fetch(BASE_URL + "/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      }).catch(() => {});
    }
    set({ user: null, accessToken: null, refreshToken: null, memberMode: false, memberModeId: null });
    await storage.deleteItem(KEY);
  },
}));
