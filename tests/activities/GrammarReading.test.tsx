import { render, screen, fireEvent, cleanup, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GrammarChoice, type GrammarChoiceActivity } from '../../src/activities/GrammarChoice';
import { ReadingQuestions, type ReadingQuestionsActivity } from '../../src/activities/ReadingQuestions';
import { GrammarChoiceSchema, ReadingQuestionsSchema } from '../../src/content/schema';
import { getActivity } from '../../src/activities/registry';
import '../../src/activities';

afterEach(cleanup);

const gc: GrammarChoiceActivity = {
  id: 'gc1', type: 'grammarChoice', homework: ['solo'], instructionEn: 'Choose.', printable: true,
  items: [
    { sentence: 'The cat is ___ the table.', options: ['in', 'on', 'under'], answer: 'under' },
    { sentence: 'Where ___ the dog?', options: ['is', 'are'], answer: 'is' },
  ],
};

const rq: ReadingQuestionsActivity = {
  id: 'rq1', type: 'readingQuestions', homework: ['parent'], instructionEn: 'Read.',
  instructionTr: 'Birlikte okuyun.', printable: true,
  text: 'Grandma is in the kitchen. She has a cake!',
  glossary: [{ word: 'grandma', tr: 'büyükanne' }, { word: 'cake', tr: 'pasta' }],
  questions: [
    { q: 'Where is Grandma?', options: ['in the kitchen', 'in the garden'], answer: 'in the kitchen' },
    { q: 'What has she got?', answer: 'a cake' },
  ],
};

const item = (sentence: string) => screen.getByRole('group', { name: sentence });

describe('GrammarChoice', () => {
  it('grammarChoice scores and records the wrong sentence', () => {
    const onComplete = vi.fn();
    render(<GrammarChoice activity={gc} mode="solo" onComplete={onComplete} />);
    const check = screen.getByRole('button', { name: /check/i }) as HTMLButtonElement;
    fireEvent.click(within(item('The cat is ___ the table.')).getByRole('button', { name: 'under' }));
    expect(check.disabled).toBe(true); // every sentence needs an answer first
    fireEvent.click(within(item('Where ___ the dog?')).getByRole('button', { name: 'are' }));
    fireEvent.click(check);
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 2, mistakes: ['Where ___ the dog?'] });
  });

  it('a child can change an answer before checking', () => {
    const onComplete = vi.fn();
    render(<GrammarChoice activity={gc} mode="solo" onComplete={onComplete} />);
    fireEvent.click(within(item('The cat is ___ the table.')).getByRole('button', { name: 'on' }));
    fireEvent.click(within(item('The cat is ___ the table.')).getByRole('button', { name: 'under' }));
    fireEvent.click(within(item('Where ___ the dog?')).getByRole('button', { name: 'is' }));
    fireEvent.click(screen.getByRole('button', { name: /check/i }));
    expect(onComplete).toHaveBeenCalledWith({ correct: 2, total: 2, mistakes: [] });
  });

  it('print mode shows sentences with their options and no buttons', () => {
    render(<GrammarChoice activity={gc} mode="print" onComplete={() => {}} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(document.body.textContent).toContain('in / on / under');
  });

  it('schema rejects an answer that is not one of the options', () => {
    const bad = { ...gc, items: [{ sentence: 'A ___ b.', options: ['x', 'y'], answer: 'z' }] };
    expect(GrammarChoiceSchema.safeParse(bad).success).toBe(false);
    expect(GrammarChoiceSchema.safeParse({ ...gc, items: [{ sentence: 'No blank.', options: ['x'], answer: 'x' }] }).success).toBe(false);
    expect(GrammarChoiceSchema.safeParse(gc).success).toBe(true);
  });
});

describe('ReadingQuestions', () => {
  it('readingQuestions shows glossary words in Turkish', () => {
    render(<ReadingQuestions activity={rq} mode="parent" onComplete={() => {}} />);
    const glossary = screen.getByRole('list', { name: /words/i });
    expect(glossary.textContent).toContain('grandma');
    expect(glossary.textContent).toContain('büyükanne');
    expect(within(glossary).getByText('büyükanne').getAttribute('lang')).toBe('tr');
  });

  it('scores option and typed answers and lists wrong questions', () => {
    const onComplete = vi.fn();
    render(<ReadingQuestions activity={rq} mode="solo" onComplete={onComplete} />);
    fireEvent.click(within(screen.getByRole('group', { name: 'Where is Grandma?' })).getByRole('button', { name: 'in the garden' }));
    fireEvent.input(screen.getByLabelText('What has she got?'), { target: { value: '  A Cake ' } });
    fireEvent.click(screen.getByRole('button', { name: /check/i }));
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 2, mistakes: ['Where is Grandma?'] });
  });

  it('print mode lays out text and answer lines', () => {
    render(<ReadingQuestions activity={rq} mode="print" onComplete={() => {}} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(document.querySelectorAll('input')).toHaveLength(0);
    expect(document.body.textContent).toContain('Grandma is in the kitchen. She has a cake!');
    expect(document.body.textContent).toContain('Where is Grandma?');
    expect(document.querySelectorAll('.answer-line')).toHaveLength(2);
    expect(document.body.textContent).toContain('büyükanne');
  });

  it('schema rejects an answer outside the options', () => {
    const bad = { ...rq, questions: [{ q: 'Q?', options: ['a', 'b'], answer: 'c' }] };
    expect(ReadingQuestionsSchema.safeParse(bad).success).toBe(false);
    expect(ReadingQuestionsSchema.safeParse(rq).success).toBe(true);
  });
});

describe('registry', () => {
  it('registers grammarChoice and readingQuestions', () => {
    expect(getActivity('grammarChoice')).toBe(GrammarChoice);
    expect(getActivity('readingQuestions')).toBe(ReadingQuestions);
  });
});
