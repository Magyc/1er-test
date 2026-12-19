// Fonction serveur « forge-envoi » : appelée par la base (pg_net) quand un e-mail est ajouté
// à la file, et toutes les 15 minutes. Elle envoie les e-mails par Brevo et efface du stockage
// les fichiers dont la ligne a été supprimée, et vérifie la vraie taille des fichiers déposés
// (compte du stockage gratuit). Protégée par le jeton partagé avec la base.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { objet, r2Actif, supprimer, taille } from '../_commun/r2.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});
const BREVO = Deno.env.get('BREVO_API_KEY');

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const paragraphes = (t: string) => esc(t).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`).join('');

type Courriel = { id: number; destinataire: string; sujet: string; corps: string; lien: string | null; bouton: string | null };
type Reglages = { site_url: string | null; email_expediteur: string | null; nom_expediteur: string | null; asso_nom: string | null };

function mise_en_page(c: Courriel, r: Reglages) {
  const site = (r.site_url || '').replace(/\/$/, '');
  const lien = c.lien && site ? `${site}/${c.lien}` : null;
  const bouton = lien
    ? `<p style="margin:24px 0"><a href="${esc(lien)}" style="background:#d9a441;color:#17120a;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">${esc(c.bouton || 'Ouvrir ForgeRôle')}</a></p>`
    : '';
  const html = `<!DOCTYPE html><html lang="fr"><body style="margin:0;background:#f4f1ea;font-family:Segoe UI,Arial,sans-serif;color:#222">
  <div style="max-width:560px;margin:0 auto;padding:24px">
    <p style="font-size:13px;letter-spacing:3px;color:#8a6a24;margin:0 0 16px">FORGERÔLE</p>
    <div style="background:#fff;border-radius:10px;padding:24px;line-height:1.5">${paragraphes(c.corps)}${bouton}</div>
    <p style="font-size:12px;color:#777;margin-top:16px">E-mail envoyé automatiquement par ForgeRôle${r.asso_nom ? `, édité par ${esc(r.asso_nom)}` : ''}. Merci de ne pas y répondre : utilisez le bouton ci-dessus.${site ? ` <a href="${esc(site)}/confidentialite.html" style="color:#777">Confidentialité</a>` : ''}</p>
  </div></body></html>`;
  const texte = `${c.corps}${lien ? `\n\n${c.bouton || 'Ouvrir ForgeRôle'} : ${lien}` : ''}\n\n-- \nE-mail automatique de ForgeRôle, merci de ne pas y répondre.`;
  return { html, texte };
}

async function envoyerCourriels(bilan: Record<string, number>) {
  if (!BREVO) return;
  const { data: r } = await sb.from('forge_reglages').select('site_url, email_expediteur, nom_expediteur, asso_nom').eq('id', 1).single();
  const reglages = r as Reglages;
  if (!reglages?.email_expediteur) return;
  const { data: lot, error } = await sb.rpc('reserver_courriels', { n: 50 });
  if (error) throw error;
  for (const c of (lot || []) as Courriel[]) {
    const { html, texte } = mise_en_page(c, reglages);
    const rep = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': BREVO, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: reglages.email_expediteur, name: reglages.nom_expediteur || 'ForgeRôle' },
        to: [{ email: c.destinataire }],
        subject: c.sujet,
        htmlContent: html,
        textContent: texte,
      }),
    });
    if (rep.ok) {
      await sb.from('courriels').update({ envoye_le: new Date().toISOString(), erreur: null }).eq('id', c.id);
      bilan.envoyes++;
    } else {
      await sb.from('courriels').update({ erreur: `${rep.status} ${(await rep.text()).slice(0, 300)}`, reserve_le: null }).eq('id', c.id);
      bilan.erreurs++;
    }
  }
}

async function purgerFichiers(bilan: Record<string, number>) {
  const { data: liste } = await sb.from('fichiers_a_supprimer').select('*').order('id').limit(200);
  for (const f of liste || []) {
    try {
      if (r2Actif) await supprimer(objet(f.bucket, f.chemin));
      else await sb.storage.from(f.bucket).remove([f.chemin]);
      await sb.rpc('liberer_stockage', { espace: f.bucket, chemins: [f.chemin] });
      await sb.from('fichiers_a_supprimer').delete().eq('id', f.id);
      bilan.fichiers++;
    } catch (e) {
      console.error('Fichier non effacé', f.bucket, f.chemin, e);
    }
  }
}

// Vérifie la taille réelle des fichiers déposés : un envoi abandonné est retiré du compte,
// un fichier plus lourd qu'annoncé (ou que 50 Mo) est effacé.
async function verifierStockage(bilan: Record<string, number>) {
  if (!r2Actif) return;
  const avant = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { data: liste } = await sb.from('stockage_objets').select('cle, octets')
    .eq('verifie', false).lt('cree_le', avant).order('cree_le').limit(200);
  for (const o of liste || []) {
    try {
      const i = o.cle.indexOf('/');
      const url = objet(o.cle.slice(0, i), o.cle.slice(i + 1));
      const reel = await taille(url);
      if (reel === null) {
        await sb.from('stockage_objets').delete().eq('cle', o.cle);
      } else if (reel > 52428800 || reel > o.octets * 1.1 + 1048576) {
        await supprimer(url);
        await sb.from('stockage_objets').delete().eq('cle', o.cle);
        console.warn('Fichier plus lourd qu\'annoncé, effacé :', o.cle, reel);
      } else {
        await sb.from('stockage_objets').update({ octets: reel, verifie: true }).eq('cle', o.cle);
      }
      bilan.verifies++;
    } catch (e) {
      console.error('Fichier non vérifié', o.cle, e);
    }
  }
}

Deno.serve(async (req) => {
  const { data: s } = await sb.from('forge_secrets').select('valeur').eq('cle', 'jeton_service').single();
  if (!s?.valeur || req.headers.get('x-forge-jeton') !== s.valeur) return new Response('Accès refusé', { status: 401 });
  const bilan = { envoyes: 0, erreurs: 0, fichiers: 0, verifies: 0 };
  try {
    await envoyerCourriels(bilan);
    await purgerFichiers(bilan);
    await verifierStockage(bilan);
  } catch (e) {
    console.error(e);
    return Response.json({ ...bilan, erreur: String(e) }, { status: 500 });
  }
  return Response.json(bilan);
});
