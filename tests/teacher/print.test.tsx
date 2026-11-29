import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../src/activities';
import u01json from '../../content/book1/units/u01-where-things-are.json';
import { loadUnit } from '../../src/content/loader';
import { PrintView } from '../../src/teacher/PrintView';
import { parseRoute } from '../../src/app/router';

const u01 = loadUnit(u01json);
const units = [u01];

afterEach(() => cleanup());

describe('Print view', () => {
  it('only printable activities render', () => {
    for (const lesson of u01.lessons) {
      const { container, unmount } = render(<PrintView units={units} unitId={u01.id} lessonId={lesson.id} />);
      const shown = [...container.querySelectorAll('[data-activity-id]')].map(e => e.getAttribute('data-activity-id'));
      expect(shown).toEqual(lesson.activities.filter(a => a.printable).map(a => a.id));
      expect(container.querySelectorAll('.activity--print').length).toBe(shown.length);
      unmount();
    }
    // Unit 1 really has non-printable activities, so the filter is exercised.
    expect(u01.lessons.flatMap(l => l.activities).some(a => !a.printable)).toBe(true);
  });

  it('no buttons except the print button', () => {
    for (const lesson of u01.lessons) {
      const print = vi.fn();
      const { unmount } = render(<PrintView units={units} unitId={u01.id} lessonId={lesson.id} onPrint={print} />);
      const buttons = screen.getAllByRole('button');
      expect(buttons.map(b => b.textContent?.trim())).toEqual(['🖨️ Yazdır / Print']);
      expect(document.querySelectorAll('input, select, textarea').length).toBe(0);
      fireEvent.click(buttons[0]!);
      expect(print).toHaveBeenCalledTimes(1);
      unmount();
    }
  });

  it('shows the child\'s name line and the lesson title', () => {
    const lesson = u01.lessons[0]!;
    render(<PrintView units={units} unitId={u01.id} lessonId={lesson.id} />);
    expect(screen.getByText(/Name \/ Adı/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(lesson.title);
  });

  it('calls window.print by default', () => {
    const spy = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<PrintView units={units} unitId={u01.id} lessonId={u01.lessons[0]!.id} />);
    fireEvent.click(screen.getByRole('button'));
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('an unknown unit or lesson shows a friendly message, not a crash', () => {
    render(<PrintView units={units} unitId="nope" lessonId="nope" />);
    expect(screen.getByRole('alert').textContent).toMatch(/not found/i);
  });

  it('router parses #/print/<unitId>/<lessonId>', () => {
    expect(parseRoute('#/print/u01-where-things-are/u01-l2')).toEqual({ kind: 'print', unitId: 'u01-where-things-are', lessonId: 'u01-l2' });
    expect(parseRoute('#/print/u01')).toEqual({ kind: 'teacher' });
  });
});
