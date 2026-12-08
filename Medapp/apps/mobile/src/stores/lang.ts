import { create } from "zustand";
import { storage } from "../storage";
import type { Lang } from "../lib/i18n";

// The language of the person this phone belongs to: in Member Mode, or on a parent's own
// login, theirs (each person chooses on their page or in Member Mode); on a caregiver's phone,
// English. LanguageSync keeps it current, Member Mode falls back on it while the profile
// loads, and the loading screen in public/index.html reads it to greet them before the app
// arrives. (Not "familyhealth.lang": that held the old phone-wide setting, which could be
// Hindi on a caregiver's phone.)
const KEY = "familyhealth.personLang";

type LangState = { lang: Lang; set: (l: Lang) => void; hydrate: () => Promise<void> };

export const useLang = create<LangState>((set) => ({
  lang: "en",
  set: (lang) => {
    set({ lang });
    storage.setItem(KEY, lang).catch(() => {});
  },
  hydrate: async () => {
    const saved = await storage.getItem(KEY).catch(() => null);
    if (saved === "hi" || saved === "en") set({ lang: saved });
  },
}));
