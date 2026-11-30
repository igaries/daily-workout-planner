import { unlockAudio } from "./audio";

let unlocked = false;

/** Prefer a male English voice; pitch 0.55, rate 1.2, volume 1. */
function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  const voices = speechSynthesis.getVoices();
  const maleHints = /male|david|daniel|alex|fred|thomas|google uk english male|microsoft david|microsoft mark/i;
  const en = voices.filter((v) => /^en(-|_)/i.test(v.lang));
  return (
    en.find((v) => maleHints.test(v.name)) ??
    en.find((v) => /en-US|en-GB/i.test(v.lang)) ??
    en[0] ??
    null
  );
}

/** Unlock speech + audio from a user gesture (iOS). */
export async function unlockSpeech(): Promise<void> {
  await unlockAudio();
  if (typeof speechSynthesis === "undefined") return;
  if (unlocked) return;
  try {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0.01;
    speechSynthesis.speak(u);
    speechSynthesis.cancel();
    unlocked = true;
  } catch {
    /* ignore */
  }
}

export function speak(text: string): void {
  if (typeof speechSynthesis === "undefined") return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = 0.55;
    u.rate = 1.2;
    u.volume = 1;
    const voice = pickVoice();
    if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

export function stopSpeech(): void {
  if (typeof speechSynthesis === "undefined") return;
  try {
    speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}
