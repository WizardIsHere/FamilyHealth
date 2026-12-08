import { useEffect } from "react";
import type { Lang } from "@familyhealth/shared";
import { useFamilies } from "../api/hooks";
import { useSession } from "../stores/session";
import { useLang } from "../stores/lang";
import { personLanguage } from "../lib/i18n";

/**
 * Keeps the phone's remembered language in step with the person it belongs to. The loading
 * screen (public/index.html) reads it to greet them before the app has loaded, and Member
 * Mode falls back on it until the profile is in.
 */
export function LanguageSync() {
  const { hydrated, user, memberMode, memberModeId } = useSession();
  const families = useFamilies();
  useEffect(() => {
    if (!hydrated) return;
    let lang: Lang = "en";
    if (user) {
      if (!families.data) return; // keep what we had until the profile is in
      lang = personLanguage(families.data, memberMode ? memberModeId : null);
    }
    if (useLang.getState().lang !== lang) useLang.getState().set(lang);
  }, [hydrated, user, memberMode, memberModeId, families.data]);
  return null;
}
