// Choisit automatiquement le mode démo ou le mode Supabase.
import { SUPABASE_URL, SUPABASE_ANON_KEY, R2_PUBLIC_URL } from './config.js?v=37';

export const MODE = SUPABASE_URL && SUPABASE_ANON_KEY ? 'supabase' : 'demo';

let api = null;

export async function getApi() {
  if (api) return api;
  if (MODE === 'supabase') {
    const m = await import('./backend-supabase.js?v=37');
    api = await m.create(SUPABASE_URL, SUPABASE_ANON_KEY, { r2: R2_PUBLIC_URL || '' });
  } else {
    const m = await import('./backend-demo.js?v=37');
    api = m.create();
  }
  return api;
}
