// Choisit automatiquement le mode démo ou le mode Supabase.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=17';

export const MODE = SUPABASE_URL && SUPABASE_ANON_KEY ? 'supabase' : 'demo';

let api = null;

export async function getApi() {
  if (api) return api;
  if (MODE === 'supabase') {
    const m = await import('./backend-supabase.js?v=17');
    api = await m.create(SUPABASE_URL, SUPABASE_ANON_KEY);
  } else {
    const m = await import('./backend-demo.js?v=17');
    api = m.create();
  }
  return api;
}
