import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PictureMatch, type PictureMatchActivity } from '../../src/activities/PictureMatch';
import { MissingLetters, type MissingLettersActivity } from '../../src/activities/MissingLetters';
import { getActivity } from '../../src/activities/registry';
import '../../src/activities';

afterEach(cleanup);

const pm: PictureMatchActivity = {
  id: 'pm1', type: 'pictureMatch', homework: ['solo'], instructionEn: 'Match.', printable: true,
  pairs: [
    { word: 'table', emoji: '🍽️' },
    { word: 'chair', emoji: '🪑' },
    { word: 'bed', emoji: '🛏️' },
  ],
};

const ml: MissingLettersActivity = {
  id: 'ml1', type: 'missingLetters', homework: ['solo'], instructionEn: 'Find the letters.', printable: true,
  words: [
    { word: 'table', hide: [1, 3], emoji: '🍽️' },
    { word: 'bed', hide: [1], emoji: '🛏️' },
  ],
};

const pick = (word: string) => fireEvent.click(screen.getByRole('button', { name: word }));
const pic = (word: string) => fireEvent.click(document.querySelector(`[data-picture="${word}"]`)!);

describe('PictureMatch', () => {
  it('pictureMatch reports correct/total and the mismatched words', () => {
    const onComplete = vi.fn();
    render(<PictureMatch activity={pm} mode="solo" onComplete={onComplete} />);
    pick('table'); pic('table');
    pick('chair'); pic('bed');
    expect(onComplete).not.toHaveBeenCalled();
    pick('bed'); pic('chair');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 3, mistakes: ['chair', 'bed'] });
  });

  it('picture buttons are big tap targets and a used word cannot be picked again', () => {
    render(<PictureMatch activity={pm} mode="solo" onComplete={() => {}} />);
    pick('table'); pic('table');
    expect((screen.getByRole('button', { name: 'table' }) as HTMLButtonElement).disabled).toBe(true);
    expect(document.querySelector('[data-picture="table"]')!.className).toContain('tap-target');
  });
});

describe('MissingLetters', () => {
  it('missingLetters accepts letters case-insensitively and lists wrong words in mistakes', () => {
    const onComplete = vi.fn();
    render(<MissingLetters activity={ml} mode="solo" onComplete={onComplete} />);
    fireEvent.input(screen.getByLabelText('table letter 2'), { target: { value: 'A' } });
    fireEvent.input(screen.getByLabelText('table letter 4'), { target: { value: 'L' } });
    fireEvent.input(screen.getByLabelText('bed letter 2'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /check/i }));
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 2, mistakes: ['bed'] });
  });
});

describe('print mode', () => {
  it('print mode renders blanks with no interactivity', () => {
    const { container } = render(
      <div>
        <PictureMatch activity={pm} mode="print" onComplete={() => {}} />
        <MissingLetters activity={ml} mode="print" onComplete={() => {}} />
      </div>,
    );
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(container.querySelectorAll('input, button, [onclick]')).toHaveLength(0);
    expect(container.textContent).toContain('t_b_e');
    expect(container.textContent).toContain('b_d');
    expect(container.textContent).toContain('chair');
  });
});

describe('registry', () => {
  it('both activities are registered', () => {
    expect(getActivity('pictureMatch')).toBe(PictureMatch);
    expect(getActivity('missingLetters')).toBe(MissingLetters);
  });
});
