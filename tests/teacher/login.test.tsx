import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TeacherGate } from '../../src/teacher/Login';
import { LocalProgressStore } from '../../src/store/localStore';
import type { ProgressStore } from '../../src/store/types';

afterEach(cleanup);

function storeWith(teacher: boolean) {
  const s = new LocalProgressStore(null) as ProgressStore;
  s.isTeacher = vi.fn(async () => teacher);
  s.signIn = vi.fn(async () => {});
  s.signOut = vi.fn(async () => {});
  return s;
}

describe('TeacherGate login', () => {
  it('asks for the email and sends a login link', async () => {
    const store = storeWith(false);
    render(<TeacherGate store={store}><p>secret</p></TeacherGate>);
    fireEvent.input(await screen.findByLabelText(/email/i), { target: { value: 'izzet@example.com' } });
    fireEvent.submit(screen.getByRole('button', { name: /send login link/i }).closest('form')!);
    await waitFor(() => expect(store.signIn).toHaveBeenCalledWith('izzet@example.com'));
    expect(await screen.findByText(/check your email/i)).toBeTruthy();
    expect(screen.queryByText('secret')).toBeNull();
  });

  it('shows a clear Log out button when logged in, which logs out', async () => {
    const store = storeWith(true);
    render(<TeacherGate store={store}><p>secret</p></TeacherGate>);
    expect(await screen.findByText('secret')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    await waitFor(() => expect(store.signOut).toHaveBeenCalled());
    expect(await screen.findByLabelText(/email/i)).toBeTruthy();
  });

  it('the local store (no login) shows neither form nor Log out', async () => {
    render(<TeacherGate store={new LocalProgressStore(null)}><p>secret</p></TeacherGate>);
    expect(await screen.findByText('secret')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /log out/i })).toBeNull();
  });
});
