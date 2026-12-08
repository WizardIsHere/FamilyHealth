import type { FamilyDto } from "@familyhealth/shared";

// Hindi for Member Mode, the screen a parent reads. English stays the default; the rest
// of the app is English for now. Every key must exist in both languages (a test checks).
export type Lang = "en" | "hi";
export const LANGS: { key: Lang; label: string; native: string }[] = [
  { key: "en", label: "English", native: "English" },
  { key: "hi", label: "Hindi", native: "हिन्दी" },
];

const en = {
  morning: "Good morning",
  afternoon: "Good afternoon",
  evening: "Good evening",
  hello: "Hello",
  takeNow: "Take now",
  nextMedicine: "Next medicine",
  readAloud: "Read aloud",
  stopReading: "Stop reading",
  tookIt: "I took it",
  nothingNow: "Nothing to take right now. This page will show the button when it is time.",
  allDone: "Nothing left to take today",
  today: "Today",
  takenOf: "{a} of {b} taken",
  noMedsTitle: "No medicines today",
  noMedsText: "When your family adds your medicines, they will show here.",
  writeDown: "Write it down",
  myBp: "My blood pressure",
  mySugar: "My blood sugar",
  myCard: "My emergency card",
  doctorToday: "Doctor today",
  exitHint: "Family member? Press and hold here to exit Member Mode",
};
type Key = keyof typeof en;

/**
 * The greeting for an hour of the day: after midnight it is too early for "good morning".
 * The web loading screen (public/index.html) follows the same rule, so the two agree.
 */
export function greetingKey(hour: number): "hello" | "morning" | "afternoon" | "evening" {
  return hour < 5 ? "hello" : hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}

const hi: Record<Key, string> = {
  morning: "सुप्रभात",
  afternoon: "नमस्कार",
  evening: "शुभ संध्या",
  hello: "नमस्ते",
  takeNow: "अभी लें",
  nextMedicine: "अगली दवा",
  readAloud: "सुनिए",
  stopReading: "रोकें",
  tookIt: "मैंने ले ली",
  nothingNow: "अभी कोई दवा लेनी नहीं है। समय होने पर यहाँ बटन दिखेगा।",
  allDone: "आज और कोई दवा लेनी नहीं है",
  today: "आज",
  takenOf: "{b} में से {a} ली गईं",
  noMedsTitle: "आज कोई दवा नहीं",
  noMedsText: "जब परिवार आपकी दवाएँ जोड़ेगा, वे यहाँ दिखेंगी।",
  writeDown: "लिख लें",
  myBp: "मेरा ब्लड प्रेशर",
  mySugar: "मेरी शुगर",
  myCard: "मेरा इमरजेंसी कार्ड",
  doctorToday: "आज डॉक्टर के पास जाना है",
  exitHint: "परिवार के सदस्य? Member Mode से बाहर निकलने के लिए यहाँ दबाए रखें",
};

export const STRINGS = { en, hi };

export function translate(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
  return STRINGS[lang][key].replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k] ?? ""));
}

export const WEEKDAYS_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
export const MONTHS_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

/** The voice for read-aloud: the phone's own Hindi or Indian English. */
export const SPEECH_LANG: Record<Lang, string> = { en: "en-IN", hi: "hi-IN" };

/** Whose phone this is, as far as language goes: the person in Member Mode, or a parent on their own login. */
export function personLanguage(families: FamilyDto[], memberModeId: string | null): Lang {
  const find = (id: string | null) => families.flatMap((f) => f.members).find((m) => m.id === id);
  if (memberModeId) return find(memberModeId)?.language ?? "en";
  // A login that only ever sees its own page belongs to that person.
  if (families.length && families.every((f) => f.role === "MEMBER")) return find(families[0].myMemberId)?.language ?? "en";
  return "en"; // a caregiver's phone: the screens are English, and so is the greeting
}
