// Fonction serveur « forge-fichiers » : donne au site des adresses signées vers Cloudflare R2.
// Elle vérifie d'abord les droits de la personne connectée avec la même règle SQL que
// Supabase Storage (public.droit_fichier), puis signe l'adresse (valable peu de temps).
// Corps attendu : { action: 'lire' | 'televerser' | 'supprimer', bucket, chemins: string[], nom? }
import { createClient } from 'npm:@supabase/supabase-js@2';
import { objet, r2Actif, signer, supprimer } from '../_commun/r2.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const ESPACES = ['bg', 'documents', 'mj', 'photos'];
const OPERATION: Record<string, string> = { lire: 'lire', televerser: 'ecrire', supprimer: 'supprimer' };

const reponse = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (!r2Actif) return reponse({ error: 'Le stockage R2 n\'est pas configuré.' }, 503);
  try {
    const { action, bucket, chemins, nom } = await req.json();
    if (!OPERATION[action] || !ESPACES.includes(bucket) || !Array.isArray(chemins) || !chemins.length || chemins.length > 200) {
      return reponse({ error: 'Demande invalide.' }, 400);
    }
    // client « au nom de » la personne connectée : les règles de la base s'appliquent
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false },
    });
    const { data: droits, error } = await sb.rpc('droits_fichiers', { b: bucket, chemins, op: OPERATION[action] });
    if (error) throw error;
    // en lecture, un fichier interdit donne simplement une adresse vide (comme Supabase Storage)
    if (!droits || (action !== 'lire' && droits.some((ok: boolean) => !ok)) || !droits.some(Boolean)) {
      return reponse({ error: 'Accès refusé à ce fichier.' }, 403);
    }

    if (action === 'supprimer') {
      await Promise.all(chemins.map((c: string) => supprimer(objet(bucket, c))));
      return reponse({ ok: true });
    }
    const urls = await Promise.all(chemins.map((c: string, i: number) => (!droits[i] ? null : action === 'lire'
      ? signer(objet(bucket, c), 'GET', 3600, nom || undefined)
      : signer(objet(bucket, c), 'PUT', 600))));
    return reponse({ urls });
  } catch (e) {
    console.error(e);
    return reponse({ error: 'Erreur du serveur de fichiers.' }, 500);
  }
});
