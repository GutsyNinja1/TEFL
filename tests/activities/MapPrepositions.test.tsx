import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/audio/speak', () => ({ speak: vi.fn(), speechAvailable: () => true }));

import { speak } from '../../src/audio/speak';
import { MapPrepositions, type MapPrepositionsActivity } from '../../src/activities/MapPrepositions';
import { MapPrepositionsSchema } from '../../src/content/schema';
import { getActivity } from '../../src/activities/registry';
import '../../src/activities';

afterEach(cleanup);
beforeEach(() => vi.mocked(speak).mockClear());

const map: MapPrepositionsActivity = {
  id: 'map1', type: 'mapPrepositions', homework: ['solo'], instructionEn: 'Listen.', printable: false,
  scene: 'grid',
  landmarks: [{ id: 'table', label: 'table', emoji: '🍽️', x: 30, y: 60 }],
  objects: [
    { id: 'cat', label: 'cat', emoji: '🐱' },
    { id: 'ball', label: 'ball', emoji: '⚽' },
  ],
  slots: [
    { id: 'on-table', x: 30, y: 45 },
    { id: 'under-table', x: 30, y: 72 },
  ],
  tasks: [
    { say: 'Put the cat under the table.', objectId: 'cat', slotId: 'under-table' },
    { say: 'Put the ball on the table.', objectId: 'ball', slotId: 'on-table' },
  ],
};

const tapObject = (label: string) => fireEvent.click(screen.getByRole('button', { name: label }));
const tapSlot = (id: string) => fireEvent.click(document.querySelector(`[data-slot="${id}"]`)!);

describe('MapPrepositions', () => {
  it('tap-tap placement into the correct slot counts as correct', () => {
    const onComplete = vi.fn();
    render(<MapPrepositions activity={map} mode="solo" onComplete={onComplete} />);
    tapObject('cat'); tapSlot('under-table');
    expect(onComplete).not.toHaveBeenCalled();
    tapObject('ball'); tapSlot('on-table');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({ correct: 2, total: 2, mistakes: [] });
  });

  it('wrong slot adds the task sentence to mistakes', () => {
    const onComplete = vi.fn();
    render(<MapPrepositions activity={map} mode="solo" onComplete={onComplete} />);
    tapObject('cat'); tapSlot('on-table');
    tapObject('ball'); tapSlot('on-table');
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 2, mistakes: ['Put the cat under the table.'] });
  });

  it('placing the wrong object is a mistake and that object stays usable for its own task', () => {
    const onComplete = vi.fn();
    render(<MapPrepositions activity={map} mode="solo" onComplete={onComplete} />);
    tapObject('ball'); tapSlot('under-table');
    expect((screen.getByRole('button', { name: 'ball' }) as HTMLButtonElement).disabled).toBe(false);
    tapObject('ball'); tapSlot('on-table');
    expect(onComplete).toHaveBeenCalledWith({ correct: 1, total: 2, mistakes: ['Put the cat under the table.'] });
  });

  it('tapping a slot with nothing selected does nothing', () => {
    const onComplete = vi.fn();
    render(<MapPrepositions activity={map} mode="solo" onComplete={onComplete} />);
    tapSlot('under-table');
    tapObject('cat'); tapSlot('under-table');
    tapObject('ball'); tapSlot('on-table');
    expect(onComplete).toHaveBeenCalledWith({ correct: 2, total: 2, mistakes: [] });
  });

  it('drag and drop onto a slot also places the object', () => {
    const onComplete = vi.fn();
    render(<MapPrepositions activity={map} mode="solo" onComplete={onComplete} />);
    fireEvent.dragStart(screen.getByRole('button', { name: 'cat' }));
    fireEvent.drop(document.querySelector('[data-slot="under-table"]')!);
    fireEvent.dragStart(screen.getByRole('button', { name: 'ball' }));
    fireEvent.drop(document.querySelector('[data-slot="on-table"]')!);
    expect(onComplete).toHaveBeenCalledWith({ correct: 2, total: 2, mistakes: [] });
  });

  it('each task is spoken via speak()', () => {
    render(<MapPrepositions activity={map} mode="solo" onComplete={() => {}} />);
    expect(speak).toHaveBeenCalledWith('Put the cat under the table.');
    tapObject('cat'); tapSlot('under-table');
    expect(speak).toHaveBeenCalledWith('Put the ball on the table.');
    expect(screen.getByText('Put the ball on the table.')).toBeTruthy();
  });

  it('print mode lists the sentences with no buttons', () => {
    const { container } = render(<MapPrepositions activity={map} mode="print" onComplete={() => {}} />);
    expect(container.querySelectorAll('button, input')).toHaveLength(0);
    expect(container.textContent).toContain('Put the cat under the table.');
    expect(speak).not.toHaveBeenCalled();
  });

  it('schema rejects a task pointing at an unknown slot', () => {
    const bad = { ...map, tasks: [{ say: 'x', objectId: 'cat', slotId: 'nowhere' }] };
    expect(MapPrepositionsSchema.safeParse(map).success).toBe(true);
    expect(MapPrepositionsSchema.safeParse(bad).success).toBe(false);
  });

  it('shows ChatGPT pictures for landmarks, objects and placed objects when they exist', () => {
    const withImages: MapPrepositionsActivity = {
      ...map,
      landmarks: [{ id: 'table', label: 'table', emoji: '🍽️', image: 'images/u01/table.webp', x: 30, y: 60 }],
      objects: [
        { id: 'cat', label: 'cat', emoji: '🐱', image: 'images/u01/cat.webp' },
        { id: 'ball', label: 'ball', emoji: '⚽' },
      ],
    };
    render(<MapPrepositions activity={withImages} mode="solo" onComplete={() => {}} />);
    const srcs = () => [...document.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    expect(srcs()).toEqual(['images/u01/table.webp', 'images/u01/cat.webp']);
    expect(screen.getByRole('button', { name: 'ball' }).textContent).toContain('⚽');
    tapObject('cat'); tapSlot('under-table');
    expect(document.querySelector('[data-slot="under-table"] img')?.getAttribute('src')).toBe('images/u01/cat.webp');
  });

  it('schema keeps an image on landmarks and objects', () => {
    const parsed = MapPrepositionsSchema.parse({
      ...map,
      landmarks: [{ id: 'table', label: 'table', emoji: '🍽️', image: 'images/u01/table.webp', x: 30, y: 60 }],
      objects: [{ id: 'cat', label: 'cat', emoji: '🐱', image: 'images/u01/cat.webp' }, map.objects[1]],
    });
    expect(parsed.landmarks?.[0].image).toBe('images/u01/table.webp');
    expect(parsed.objects[0].image).toBe('images/u01/cat.webp');
  });

  it('is registered', () => {
    expect(getActivity('mapPrepositions')).toBe(MapPrepositions);
  });
});
