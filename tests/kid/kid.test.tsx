import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import '../../src/activities';
import u01json from '../../content/book1/units/u01-where-things-are.json';
import { loadUnit } from '../../src/content/loader';
import { LocalProgressStore } from '../../src/store/localStore';
import { KidApp, KID_CODE_KEY } from '../../src/kid/KidLink';

const u01 = loadUnit(u01json);
const units = [u01];

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    map: m,
  };
}

async function setup(firstName = 'Zümra', grade: 2 | 3 | 4 = 2, ids = ['u01-l1-words', 'u01-l1-write']) {
  const store = new LocalProgressStore(null);
  const s = await store.addStudent(firstName, grade);
  await store.placeStudent(s.id, 'u01-where-things-are', 'u01-l1');
  const a = await store.assign(s.id, 'u01-l1', ids);
  return { store, s, a };
}

afterEach(() => cleanup());

describe('Kid view', () => {
  it('unknown code shows "Mr. Isaac\'a sor / Ask Mr. Isaac" screen', async () => {
    const { store } = await setup();
    render(<KidApp store={store} units={units} code="ZZZZZZ" storage={memoryStorage()} />);
    const box = await screen.findByRole('alert');
    expect(box.textContent).toMatch(/Mr\. Isaac'a sor/);
    expect(box.textContent).toMatch(/Ask Mr\. Isaac/);
  });

  it('no code and nothing saved also shows the ask screen', async () => {
    const { store } = await setup();
    render(<KidApp store={store} units={units} code="" storage={memoryStorage()} />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Ask Mr\. Isaac/);
  });

  it('a student with no assignment yet gets the ask screen, not a crash', async () => {
    const store = new LocalProgressStore(null);
    const s = await store.addStudent('Kerem', 3);
    render(<KidApp store={store} units={units} code={s.linkCode} storage={memoryStorage()} />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Ask Mr\. Isaac/);
  });

  it('saves the code on the device and uses it next time without a code', async () => {
    const { store, s } = await setup('Hüseyin Efe');
    const storage = memoryStorage();
    render(<KidApp store={store} units={units} code={s.linkCode.toLowerCase()} storage={storage} />);
    expect(await screen.findByRole('heading', { level: 1, name: /Hüseyin Efe/ })).toBeTruthy();
    expect(storage.getItem(KID_CODE_KEY)).toBe(s.linkCode);
    cleanup();
    render(<KidApp store={store} units={units} code="" storage={storage} />);
    expect(await screen.findByRole('heading', { level: 1, name: /Hüseyin Efe/ })).toBeTruthy();
  });

  it('greets by first name and shows the assigned activities as marked cards', async () => {
    const { store, s } = await setup('Zümra');
    render(<KidApp store={store} units={units} code={s.linkCode} storage={memoryStorage()} />);
    expect(await screen.findByRole('heading', { level: 1, name: /Zümra/ })).toBeTruthy();
    const cards = screen.getAllByRole('button', { name: /🧒|👨‍👩‍👧/ });
    expect(cards).toHaveLength(2);
    expect(cards[0].textContent).toContain('🧒');
    expect(cards[1].textContent).toContain('👨‍👩‍👧');
  });

  it('parent cards show Turkish instructions', async () => {
    const { store, s } = await setup();
    const write = u01.lessons[0].activities.find(a => a.id === 'u01-l1-write')!;
    render(<KidApp store={store} units={units} code={s.linkCode} storage={memoryStorage()} />);
    const card = await screen.findByRole('button', { name: /👨‍👩‍👧/ });
    const tr = card.querySelector('[lang="tr"]');
    expect(tr?.textContent).toBe(write.instructionTr);
    // solo cards have no Turkish block
    const solo = screen.getByRole('button', { name: /🧒/ });
    expect(solo.querySelector('[lang="tr"]')).toBeNull();
    // and the parent activity itself runs in parent mode, Turkish first
    fireEvent.click(card);
    expect((await screen.findByText(write.instructionTr!)).getAttribute('lang')).toBe('tr');
  });

  it('finishing an activity records a result and shows a star', async () => {
    const { store, s, a } = await setup('Duru', 2, ['u01-l1-write']);
    render(<KidApp store={store} units={units} code={s.linkCode} storage={memoryStorage()} />);
    fireEvent.click(await screen.findByRole('button', { name: /👨‍👩‍👧/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Çok iyi' }));
    const done = screen.getByRole('button', { name: /Bitti/ });
    fireEvent.click(done);
    fireEvent.click(done); // a double-tap still records one result
    expect(await screen.findByText(/⭐/)).toBeTruthy();
    await waitFor(async () => {
      const rs = await store.resultsFor(s.id);
      expect(rs).toHaveLength(1);
      expect(rs[0]).toMatchObject({ assignmentId: a.id, activityId: 'u01-l1-write', mode: 'parent', rating: 'happy' });
    });
    fireEvent.click(screen.getByRole('button', { name: /home|🏠/i }));
    const card = await screen.findByRole('button', { name: /👨‍👩‍👧/ });
    expect(card.textContent).toContain('⭐');
  });

  it('grade sets the style variant', async () => {
    const young = await setup('Ali', 2);
    const { container } = render(<KidApp store={young.store} units={units} code={young.s.linkCode} storage={memoryStorage()} />);
    await screen.findByRole('heading', { level: 1 });
    expect(container.querySelector('.kid')!.classList.contains('kid--young')).toBe(true);
    cleanup();
    const older = await setup('Kerem', 4);
    const r2 = render(<KidApp store={older.store} units={units} code={older.s.linkCode} storage={memoryStorage()} />);
    await screen.findByRole('heading', { level: 1 });
    expect(r2.container.querySelector('.kid')!.classList.contains('kid--older')).toBe(true);
    expect(within(r2.container as HTMLElement).queryByText(/🎉/)).toBeNull();
  });
});
