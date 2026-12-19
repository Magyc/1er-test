// =====================================================================
//  Configuration du site
//  Laissez ces deux valeurs vides pour utiliser le MODE DÉMO
//  (données fictives enregistrées seulement dans votre navigateur).
//  Remplissez-les avec les valeurs de votre projet Supabase
//  (Project Settings > API) pour passer en mode réel.
// =====================================================================
export const SUPABASE_URL = 'https://bpllhttcrjpulggwovrt.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_QV-NaQKc4EgfT0VgyT4xCg_pZSRl20E';
// Facultatif : adresse publique du bucket Cloudflare R2 « forge-public »
// (ex. https://fichiers.mon-domaine.fr). Vide = les fichiers restent dans Supabase Storage.
export const R2_PUBLIC_URL = 'https://pub-6cffbd4aee204e819bbf906d30c8e910.r2.dev';
// Adresses où le site reste en MODE DÉMO même si Supabase est configuré :
// la copie GitHub Pages sert de bac à sable, le vrai site est sur son propre domaine.
export const DEMO_SUR = ['github.io', 'localhost', '127.0.0.1'];
