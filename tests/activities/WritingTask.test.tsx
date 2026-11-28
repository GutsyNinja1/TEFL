import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WritingTask, type WritingActivity } from '../../src/activities/WritingTask';
import { WritingSchema } from '../../src/content/schema';
import { getActivity } from '../../src/activities/registry';
import '../../src/activities';

afterEach(cleanup);

const wt: WritingActivity = {
  id: 'w1', type: 'writing', homework: ['parent'], printable: true,
  instructionEn: 'Look at your room. Write two sentences.',
  instructionTr: 'Çocuğunuzla odasına bakın.',
  prompt: 'Where are your things? Write: My bag is on the chair.',
  model: 'My bag is on the chair. My ball is under the bed.',
  lines: 3,
};

describe('WritingTask', () => {
  it('parent mode reports done with the chosen rating', () => {
    const onComplete = vi.fn();
    render(<WritingTask activity={wt} mode="parent" onComplete={onComplete} />);
    const done = screen.getByRole('button', { name: /bitti/i }) as HTMLButtonElement;
    expect(done.disabled).toBe(true); // a face must be chosen first
    fireEvent.click(screen.getByRole('button', { name: /emin değil/i }));
    fireEvent.click(screen.getByRole('button', { name: /çok iyi/i }));
    fireEvent.click(done);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 1, mistakes: [], rating: 'happy' });
  });

  it('parent mode has no text input', () => {
    render(<WritingTask activity={wt} mode="parent" onComplete={() => {}} />);
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(document.querySelectorAll('input, textarea, [contenteditable]')).toHaveLength(0);
    expect(document.body.textContent).toContain(wt.prompt);
  });

  it('print mode renders N lines', () => {
    render(<WritingTask activity={wt} mode="print" onComplete={() => {}} />);
    expect(document.querySelectorAll('.answer-line')).toHaveLength(3);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(document.body.textContent).toContain(wt.prompt);
  });

  it('lesson mode shows prompt, ruled lines and a done button without a rating', () => {
    const onComplete = vi.fn();
    render(<WritingTask activity={wt} mode="lesson" onComplete={onComplete} />);
    expect(document.querySelectorAll('.answer-line')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: /done/i }));
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 1, mistakes: [] });
  });

  it('schema needs a prompt and a positive whole number of lines; registry knows writing', () => {
    expect(WritingSchema.safeParse(wt).success).toBe(true);
    expect(WritingSchema.safeParse({ ...wt, lines: 0 }).success).toBe(false);
    expect(WritingSchema.safeParse({ ...wt, lines: 2.5 }).success).toBe(false);
    expect(WritingSchema.safeParse({ ...wt, prompt: '' }).success).toBe(false);
    expect(getActivity('writing')).toBe(WritingTask);
  });
});
