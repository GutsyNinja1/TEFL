// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { existsSync } from 'node:fs';
import { loadBook, loadUnit } from '../../src/content/loader';

const root = join(process.cwd(), 'content', 'book1');
const unitsDir = join(root, 'units');
const unitFiles = readdirSync(unitsDir).filter((f) => f.endsWith('.json'));
const readJson = (p: string): unknown => JSON.parse(readFileSync(p, 'utf8'));

describe('real content', () => {
  it('every unit file in content/ loads', () => {
    expect(unitFiles.length).toBeGreaterThan(0);
    for (const f of unitFiles) {
      const unit = loadUnit(readJson(join(unitsDir, f)));
      expect(unit.id).toBe(basename(f, '.json'));
    }
  });

  it('unit 1 has 3 lessons each with ≥2 solo and ≥1 parent activities', () => {
    const unit = loadUnit(readJson(join(unitsDir, 'u01-where-things-are.json')));
    expect(unit.ready).toBe(true);
    expect(unit.lessons).toHaveLength(3);
    for (const lesson of unit.lessons) {
      const acts = lesson.activities;
      expect(acts.length, lesson.id).toBeGreaterThanOrEqual(5);
      expect(new Set(acts.map((a) => a.type)).size, lesson.id).toBeGreaterThanOrEqual(4);
      expect(acts.filter((a) => a.homework.includes('solo')).length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(acts.filter((a) => a.homework.includes('parent')).length, lesson.id).toBeGreaterThanOrEqual(1);
      expect(
        acts.some((a) => a.printable && (a.type === 'readingQuestions' || a.type === 'writing')),
        `${lesson.id} needs a printable reading or writing`,
      ).toBe(true);
    }
  });

  it('book.json lists every unit file', () => {
    const book = loadBook(readJson(join(root, 'book.json')));
    const ids = new Set(book.units.map((u) => u.id));
    for (const f of unitFiles) expect(ids.has(basename(f, '.json')), f).toBe(true);
    expect(book.units.length).toBeGreaterThanOrEqual(12);
    // Order numbers are unique.
    expect(new Set(book.units.map((u) => u.order)).size).toBe(book.units.length);
    // A unit listed as ready must have its file and be ready in it.
    for (const u of book.units) {
      const file = unitFiles.find((f) => basename(f, '.json') === u.id);
      if (file) expect(loadUnit(readJson(join(unitsDir, file))).ready).toBe(u.ready);
      else expect(u.ready).toBe(false);
    }
  });

  it('book 2 (Movers) sketch loads with every unit not ready', () => {
    const book2 = loadBook(readJson(join(process.cwd(), 'content', 'book2', 'book.json')));
    expect(book2.units.length).toBeGreaterThanOrEqual(4);
    expect(book2.units.every((u) => !u.ready)).toBe(true);
  });
});

/** Every item that shows a picture, with where it sits (for messages). */
function pictureItems(unit: ReturnType<typeof loadUnit>) {
  const items: { where: string; image?: string }[] = [];
  for (const l of unit.lessons)
    for (const a of l.activities) {
      const add = (list: { image?: string }[] | undefined, key: string) =>
        list?.forEach((x, i) => items.push({ where: `${a.id} ${key}[${i}]`, image: x.image }));
      if (a.type === 'pictureMatch') add(a.pairs, 'pairs');
      if (a.type === 'missingLetters') add(a.words, 'words');
      if (a.type === 'crossword') add(a.words, 'words');
      if (a.type === 'mapPrepositions') {
        add(a.objects, 'objects');
        add(a.landmarks, 'landmarks');
      }
    }
  return items;
}

describe('real content pictures', () => {
  const units = unitFiles.map((f) => loadUnit(readJson(join(unitsDir, f))));

  it('every image path points at a file in public/ (relative, so it works under the Pages base path)', () => {
    for (const unit of units)
      for (const it of pictureItems(unit).filter((x) => x.image)) {
        expect(it.image!.startsWith('/'), it.where).toBe(false);
        expect(existsSync(join(process.cwd(), 'public', it.image!)), `${it.where}: ${it.image}`).toBe(true);
      }
  });

  it('a ready unit has a picture for every item', () => {
    for (const unit of units.filter((u) => u.ready))
      for (const it of pictureItems(unit)) expect(it.image, `${unit.id} ${it.where}`).toBeTruthy();
  });
});

describe('real content crosswords', () => {
  it('every crossword in the book lays out with no unplaced words', async () => {
    const { layoutCrossword } = await import('../../src/activities/crossword/layout');
    for (const f of unitFiles) {
      const unit = loadUnit(readJson(join(unitsDir, f)));
      for (const lesson of unit.lessons)
        for (const a of lesson.activities)
          if (a.type === 'crossword') expect(layoutCrossword(a.words).unplaced, a.id).toEqual([]);
    }
  });
});
