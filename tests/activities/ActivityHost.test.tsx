import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActivityHost } from '../../src/activities/ActivityHost';
import { registerActivity, getActivity } from '../../src/activities/registry';
import type { ActivityProps } from '../../src/activities/types';
import type { Activity } from '../../src/content/schema';

function DoubleFinish({ onComplete }: ActivityProps<Activity>) {
  return (
    <button
      onClick={() => {
        onComplete({ correct: 3, total: 4, mistakes: ['bed'] });
        onComplete({ correct: 3, total: 4, mistakes: ['bed'] });
      }}
    >
      finish
    </button>
  );
}

const activity = {
  id: 'u01-l1-a1',
  type: 'pictureMatch',
  homework: ['solo', 'parent'],
  instructionEn: 'Match the words and pictures.',
  instructionTr: 'Çocuğunuzla kelimeleri ve resimleri eşleştirin. Şişe, ığdır, İzmir.',
  printable: true,
} as Activity;

const realSpeech = (window as { speechSynthesis?: unknown }).speechSynthesis;

afterEach(() => {
  cleanup();
  (window as { speechSynthesis?: unknown }).speechSynthesis = realSpeech;
});

describe('ActivityHost', () => {
  it('onResult fires once when complete is triggered twice quickly', () => {
    registerActivity('pictureMatch', DoubleFinish);
    const onResult = vi.fn();
    render(<ActivityHost activity={activity} mode="solo" onResult={onResult} />);
    const btn = screen.getByText('finish');
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(onResult).toHaveBeenCalledTimes(1);
    const r = onResult.mock.calls[0][0];
    expect(r).toMatchObject({ activityId: 'u01-l1-a1', mode: 'solo', correct: 3, total: 4, mistakes: ['bed'] });
    expect(typeof r.at).toBe('string');
    expect(Number.isNaN(Date.parse(r.at))).toBe(false);
  });

  it('hides speaker button when speechSynthesis is undefined', () => {
    registerActivity('pictureMatch', DoubleFinish);
    delete (window as { speechSynthesis?: unknown }).speechSynthesis;
    render(<ActivityHost activity={activity} mode="solo" onResult={() => {}} />);
    expect(screen.getByText('Match the words and pictures.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /listen/i })).toBeNull();
    expect(screen.getByText('finish')).toBeTruthy();
  });

  it('shows speaker button when speechSynthesis exists', () => {
    registerActivity('pictureMatch', DoubleFinish);
    (window as { speechSynthesis?: unknown }).speechSynthesis = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] };
    render(<ActivityHost activity={activity} mode="solo" onResult={() => {}} />);
    expect(screen.getByRole('button', { name: /listen/i })).toBeTruthy();
  });

  it('parent mode shows instructionTr', () => {
    registerActivity('pictureMatch', DoubleFinish);
    render(<ActivityHost activity={activity} mode="parent" onResult={() => {}} />);
    expect(screen.getByText(activity.instructionTr!)).toBeTruthy();
  });

  it('unknown type renders a friendly fallback', () => {
    const weird = { ...activity, id: 'x1', type: 'notAThing' } as unknown as Activity;
    expect(getActivity('notAThing')).toBeUndefined();
    render(<ActivityHost activity={weird} mode="solo" onResult={() => {}} />);
    const box = screen.getByRole("status");
    expect(box.textContent).toMatch(/Ask Mr\. Isaac/);
    expect(box.textContent).toContain("sorun");
  });
});
