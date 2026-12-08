import { create } from "zustand";
import { storage } from "../storage";
import { translate, type Lang } from "../lib/i18n";

const KEY = "familyhealth.lang";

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

/** `tr("takeNow")` in the chosen language. */
export function useTr() {
  const lang = useLang((s) => s.lang);
  return { lang, tr: (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(lang, key, vars) };
}
