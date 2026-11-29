import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { ProgressStore } from '../store/types';

type Props = { store: ProgressStore; children: ComponentChildren };

/**
 * Shows the teacher view only when the store says the teacher is logged in.
 * Online stores get an email login (a magic link) and a clearly visible "Log out" button,
 * for when Mr. Isaac uses a family tablet.
 */
export function TeacherGate({ store, children }: Props) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    store.isTeacher().then(v => { if (live) setOk(v); }, () => { if (live) setOk(false); });
    return () => { live = false; };
  }, [store]);

  if (ok === null) return <p class="teacher__loading">Loading…</p>;
  if (!ok) return <LoginForm store={store} />;
  return (
    <>
      {store.signOut && (
        <div class="teacher-bar">
          <button
            type="button"
            class="teacher-bar__logout"
            onClick={async () => {
              await store.signOut!();
              setOk(false);
            }}
          >
            🚪 Log out
          </button>
        </div>
      )}
      {children}
    </>
  );
}

function LoginForm({ store }: { store: ProgressStore }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  return (
    <main class="teacher-login">
      <h1>Teacher login</h1>
      <p>Only Mr. Isaac can open this page.</p>
      {store.signIn &&
        (state === 'sent' ? (
          <p class="teacher-login__sent">Check your email and open the login link on this device.</p>
        ) : (
          <form
            onSubmit={async e => {
              e.preventDefault();
              if (!email.trim()) return;
              setState('sending');
              try {
                await store.signIn!(email.trim());
                setState('sent');
              } catch {
                setState('error');
              }
            }}
          >
            <label>
              Email{' '}
              <input type="email" autoComplete="email" required value={email} onInput={e => setEmail((e.target as HTMLInputElement).value)} />
            </label>{' '}
            <button type="submit" disabled={state === 'sending'}>
              Send login link
            </button>
            {state === 'error' && <p class="teacher-login__error">That didn't work. Check the email and your internet, then try again.</p>}
          </form>
        ))}
    </main>
  );
}
