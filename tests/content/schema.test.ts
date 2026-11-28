// @vitest-environment node
import { loadUnit, loadBook, ContentError } from '../../src/content/loader';

function minimalUnit(overrides: Record<string, unknown> = {}) {
  return {
    id: 'u01-test',
    book: 1,
    order: 1,
    title: 'Test unit',
    theme: 'testing',
    ready: false,
    lessons: [
      {
        id: 'l1',
        title: 'Lesson 1',
        goals: ['say where things are'],
        activities: [
          {
            id: 'a1',
            type: 'pictureMatch',
            homework: ['solo'],
            instructionEn: 'Match the words and pictures.',
            printable: true,
            pairs: [{ word: 'bed', emoji: '🛏️' }],
          },
          {
            id: 'a2',
            type: 'writing',
            homework: ['parent'],
            instructionEn: 'Write about your room.',
            instructionTr: 'Çocuğunuzla odasını anlatan iki cümle yazın.',
            printable: true,
            prompt: 'Where are your things?',
            lines: 2,
          },
        ] as Record<string, unknown>[],
      },
    ],
    ...overrides,
  };
}

function withActivity(activity: Record<string, unknown>) {
  const u = minimalUnit();
  (u.lessons[0].activities as unknown[]).push(activity);
  return u;
}

test('accepts a valid minimal unit', () => {
  const unit = loadUnit(minimalUnit());
  expect(unit.id).toBe('u01-test');
  expect(unit.lessons[0].activities).toHaveLength(2);
  expect(unit.lessons[0].activities[1].instructionTr).toContain('Çocuğunuzla');
});

test('rejects parent homework without instructionTr', () => {
  const bad = withActivity({
    id: 'a-parent-missing-tr',
    type: 'grammarChoice',
    homework: ['solo', 'parent'],
    instructionEn: 'Choose the right word.',
    printable: false,
    items: [{ sentence: 'The cat is ___ the box.', options: ['in', 'on'], answer: 'in' }],
  });
  expect(() => loadUnit(bad)).toThrow(ContentError);
  expect(() => loadUnit(bad)).toThrow(/a-parent-missing-tr/);
  expect(() => loadUnit(bad)).toThrow(/u01-test/);
});

test('rejects unknown activity type', () => {
  const bad = withActivity({
    id: 'a3',
    type: 'karaoke',
    homework: [],
    instructionEn: 'Sing!',
    printable: false,
  });
  expect(() => loadUnit(bad)).toThrow(ContentError);
});

test('rejects duplicate activity ids within a unit', () => {
  const u = minimalUnit();
  u.lessons.push({
    id: 'l2',
    title: 'Lesson 2',
    goals: [],
    activities: [
      {
        id: 'a1',
        type: 'crossword',
        homework: ['solo'],
        instructionEn: 'Do the crossword.',
        printable: true,
        words: [
          { word: 'cat', clue: '🐱' },
          { word: 'table', clue: '🍽️' },
        ],
      },
    ],
  });
  expect(() => loadUnit(u)).toThrow(/duplicate.*a1/i);
});

test('loadBook accepts a book outline', () => {
  const book = loadBook({
    id: 'book1',
    title: 'Book 1',
    units: [{ id: 'u01-test', title: 'Test unit', order: 1, ready: false }],
  });
  expect(book.units[0].id).toBe('u01-test');
});

test('loadBook rejects a unit without an id', () => {
  expect(() => loadBook({ id: 'book1', title: 'Book 1', units: [{ title: 'x', order: 1, ready: true }] })).toThrow(
    ContentError,
  );
});

test('rejects a pictureMatch pair with neither image nor emoji', () => {
  const u = withActivity({
    id: 'pm-bad', type: 'pictureMatch', homework: [], instructionEn: 'Match.', printable: true,
    pairs: [{ word: 'cat' }],
  });
  expect(() => loadUnit(u)).toThrow(ContentError);
});

test('rejects missingLetters hide index outside the word', () => {
  const u = withActivity({
    id: 'ml-bad', type: 'missingLetters', homework: [], instructionEn: 'Find.', printable: true,
    words: [{ word: 'bed', hide: [3], emoji: '🛏️' }],
  });
  expect(() => loadUnit(u)).toThrow(/ml-bad|hide/);
});
