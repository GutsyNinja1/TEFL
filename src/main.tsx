import { render } from 'preact';
import { createClient } from '@supabase/supabase-js';
import './activities';
import './styles/activities.css';
import './styles/teacher.css';
import './styles/kid.css';
import './styles/print.css';
import { book1Units } from './content/bookData';
import { LocalProgressStore } from './store/localStore';
import { SupabaseProgressStore } from './store/supabaseStore';
import { supabaseBackend } from './store/supabaseBackend';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './store/supabaseConfig';
import { App } from './app/App';

function makeStore() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return new LocalProgressStore();
  // PKCE puts the login code in ?code=…, so it never clashes with the #/… routes.
  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } });
  const store = new SupabaseProgressStore(supabaseBackend(client));
  // Results made offline are sent when the tablet is back online, and at every start.
  window.addEventListener('online', () => void store.flush());
  void store.flush();
  return store;
}

render(<App store={makeStore()} units={book1Units} />, document.getElementById('app')!);
