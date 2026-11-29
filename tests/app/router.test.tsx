import { describe, expect, it } from 'vitest';
import { parseRoute } from '../../src/app/router';

describe('router', () => {
  it('parses teacher, kid and unknown hashes', () => {
    expect(parseRoute('')).toEqual({ kind: 'teacher' });
    expect(parseRoute('#/')).toEqual({ kind: 'teacher' });
    expect(parseRoute('#/k/ab3def')).toEqual({ kind: 'kid', code: 'AB3DEF' });
    expect(parseRoute('#/k/')).toEqual({ kind: 'kid', code: '' });
    expect(parseRoute('#/k')).toEqual({ kind: 'kid', code: '' });
    expect(parseRoute('#/k/AB%203DEF')).toEqual({ kind: 'kid', code: 'AB3DEF' });
    expect(parseRoute('#/something-else')).toEqual({ kind: 'teacher' });
  });
  it('never throws on a broken percent escape', () => {
    expect(parseRoute('#/k/%E0%A4%A')).toEqual({ kind: 'kid', code: '%E0%A4%A'.toUpperCase() });
  });
});

import { render, screen, cleanup } from '@testing-library/preact';
import { App } from '../../src/app/App';
import { LocalProgressStore } from '../../src/store/localStore';

describe('App', () => {
  it('opens the kid view for #/k/<code> and the teacher view otherwise', async () => {
    location.hash = '#/k/NOPE99';
    render(<App store={new LocalProgressStore(null)} units={[]} />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Ask Mr\. Isaac/);
    cleanup();
    location.hash = '';
    render(<App store={new LocalProgressStore(null)} units={[]} />);
    expect(await screen.findByLabelText(/first name/i)).toBeTruthy();
    cleanup();
  });
});
