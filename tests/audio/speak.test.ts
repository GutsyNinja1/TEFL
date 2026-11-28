import { afterEach, describe, expect, it, vi } from 'vitest';
import { speak, speechAvailable } from '../../src/audio/speak';

const w = window as unknown as { speechSynthesis?: unknown; SpeechSynthesisUtterance?: unknown };
const real = { s: w.speechSynthesis, u: w.SpeechSynthesisUtterance };
afterEach(() => { w.speechSynthesis = real.s; w.SpeechSynthesisUtterance = real.u; });

describe('speak', () => {
  it('is a no-op when speechSynthesis is undefined', () => {
    delete w.speechSynthesis;
    expect(speechAvailable()).toBe(false);
    expect(() => speak('Where is the cat?')).not.toThrow();
  });

  it('speaks with an en-GB voice at rate 0.85', () => {
    const spoken: { text: string; lang: string; rate: number; voice: unknown }[] = [];
    const gb = { lang: 'en-GB', name: 'GB' };
    w.SpeechSynthesisUtterance = class { lang = ''; rate = 1; voice: unknown = null; constructor(public text: string) {} };
    w.speechSynthesis = { cancel: vi.fn(), getVoices: () => [{ lang: 'en-US', name: 'US' }, gb], speak: (u: never) => spoken.push(u) };
    expect(speechAvailable()).toBe(true);
    speak('Where is the cat?');
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: 'Where is the cat?', lang: 'en-GB', rate: 0.85, voice: gb });
  });
});
