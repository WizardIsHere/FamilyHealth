import * as Speech from "expo-speech";
import { create } from "zustand";

// Read-aloud for Member Mode. Uses the phone's own text-to-speech (the browser's on
// the web), so nothing leaves the device. Indian English first; the system falls back
// to its default English voice if that isn't installed.
const VOICE = { rate: 0.9, pitch: 1 } as const;

type SpeechState = {
  speaking: boolean;
  /** Set when the app was opened from a dose reminder: Member Mode reads the dose out once. */
  autoRead: boolean;
  requestAutoRead: () => void;
  takeAutoRead: () => boolean;
};

export const useSpeech = create<SpeechState>((set, get) => ({
  speaking: false,
  autoRead: false,
  requestAutoRead: () => set({ autoRead: true }),
  takeAutoRead: () => {
    if (!get().autoRead) return false;
    set({ autoRead: false });
    return true;
  },
}));

export function speak(text: string, language = "en-IN") {
  Speech.stop();
  const done = () => useSpeech.setState({ speaking: false });
  useSpeech.setState({ speaking: true });
  Speech.speak(text, { ...VOICE, language, onDone: done, onStopped: done, onError: done });
}

export function stopSpeaking() {
  Speech.stop();
  useSpeech.setState({ speaking: false });
}
