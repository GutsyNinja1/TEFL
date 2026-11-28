type Synth = {
  speak(u: unknown): void;
  cancel(): void;
  getVoices(): { lang: string }[];
};

function synth(): Synth | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { speechSynthesis?: Synth }).speechSynthesis;
}

/** True when the browser can speak (some Android browsers cannot). */
export function speechAvailable(): boolean {
  const s = synth();
  return !!s && typeof s.speak === 'function';
}

/** Speak English aloud for the child: en-GB voice, slow rate. No-op when unavailable. */
export function speak(text: string): void {
  const s = synth();
  const Utterance = (window as unknown as { SpeechSynthesisUtterance?: new (t: string) => {
    lang: string; rate: number; voice: unknown;
  } }).SpeechSynthesisUtterance;
  if (!s || !Utterance) return;
  try {
    s.cancel();
    const u = new Utterance(text);
    u.lang = 'en-GB';
    u.rate = 0.85;
    const voice = s.getVoices().find((v) => v.lang === 'en-GB') ?? s.getVoices().find((v) => v.lang?.startsWith('en'));
    if (voice) u.voice = voice;
    s.speak(u);
  } catch {
    // Speech is a nice-to-have; never crash the activity.
  }
}
