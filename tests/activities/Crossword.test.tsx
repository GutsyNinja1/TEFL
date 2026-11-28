import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Crossword, type CrosswordActivity } from '../../src/activities/crossword/Crossword';
import { layoutCrossword } from '../../src/activities/crossword/layout';
import { getActivity } from '../../src/activities/registry';
import '../../src/activities';

afterEach(cleanup);

const cw: CrosswordActivity = {
  id: 'cw1', type: 'crossword', homework: ['solo'], instructionEn: 'Write the words.', printable: true,
  words: [
    { word: 'cat', clue: '🐱' },
    { word: 'table', clue: '🍽️' },
  ],
};

const typeWord = (word: string, letters = word) => {
  const p = layoutCrossword(cw.words).placements.find((x) => x.word === word)!;
  [...letters].forEach((ch, i) => {
    const [r, c] = p.dir === 'across' ? [p.row, p.col + i] : [p.row + i, p.col];
    fireEvent.input(document.querySelector(`[data-cell="${r},${c}"]`)!, { target: { value: ch } });
  });
};

describe('Crossword', () => {
  it('is registered', () => {
    expect(getActivity('crossword')).toBe(Crossword);
  });

  it('typing correct letters completes and reports', () => {
    const onComplete = vi.fn();
    render(<Crossword activity={cw} mode="solo" onComplete={onComplete} />);
    typeWord('table', 'TABLE');
    expect(onComplete).not.toHaveBeenCalled();
    typeWord('cat');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ correct: 2, total: 2, mistakes: [] });
  });

  it('check lists wrong words in mistakes', () => {
    const onComplete = vi.fn();
    render(<Crossword activity={cw} mode="solo" onComplete={onComplete} />);
    typeWord('table');
    fireEvent.click(screen.getByRole('button', { name: /check/i }));
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 2, mistakes: ['cat'] });
  });

  it('each square has a spoken-friendly label', () => {
    render(<Crossword activity={cw} mode="solo" onComplete={() => {}} />);
    expect(screen.getAllByLabelText(/^\d+ (across|down) letter \d+$/).length).toBe(7);
  });

  it('shows the emoji clues next to their numbers', () => {
    render(<Crossword activity={cw} mode="solo" onComplete={() => {}} />);
    expect(document.querySelector('.crossword__clues')!.textContent).toContain('🐱');
  });

  it('print mode draws empty boxes with no inputs or buttons', () => {
    render(<Crossword activity={cw} mode="print" onComplete={() => {}} />);
    expect(document.querySelectorAll('input').length).toBe(0);
    expect(document.querySelectorAll('button').length).toBe(0);
    expect(document.querySelectorAll('.crossword__cell--letter').length).toBe(7);
    expect(document.querySelector('.crossword')!.textContent).not.toMatch(/table/);
  });
});
