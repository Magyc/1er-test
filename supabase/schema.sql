-- =====================================================================
--  Base de données du site du GN (à coller dans Supabase > SQL Editor)
--  Crée les tables, les règles de sécurité et les espaces de fichiers.
--  Peut être relancé sans danger après une mise à jour du site.
--
--  Rôles :
--   joueur : voit et modifie ses propres données
--   mj     : ne voit que les joueurs dont il est MJ référent (perso, BG,
--            fiche secrète), ajoute des documents, ne voit pas les infos
--            personnelles, ne supprime rien, ne publie pas d'annonces
--   mjplus : accès à tous les joueurs + infos personnelles, suppressions,
--            annonces, réglages, attribution des MJ référents, validations
--   admin  : tout ce que fait un MJ+ + gestion des comptes (rôles, suppression)
-- =====================================================================

-- ---------- Profils (nom et rôle, visibles par les organisateurs) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'joueur',
  photo_chemin text,
  prenom text,
  nom text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists photo_chemin text;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('joueur', 'mj', 'mjplus', 'admin'));

-- ---------- Infos personnelles (le joueur lui-même, MJ+ et admin seulement) ----------
create table if not exists public.coordonnees (
  id uuid primary key references public.profiles(id) on delete cascade,
  email text,
  date_naissance date,
  telephone text,
  urgence_nom text,
  urgence_telephone text,
  regime text,
  sante text,
  remarques text,
  updated_at timestamptz not null default now()
);

alter table public.coordonnees add column if not exists discord text;
alter table public.coordonnees add column if not exists valide_par uuid references public.profiles(id) on delete set null;
alter table public.coordonnees add column if not exists valide_le timestamptz;

-- ---------- MJ référents : quel MJ suit quel joueur (attribués par les MJ+) ----------
create table if not exists public.referents (
  joueur_id uuid not null references public.profiles(id) on delete cascade,
  mj_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (joueur_id, mj_id)
);

-- ---------- Fonctions de rôle ----------
create or replace function public.mon_role()
returns text
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.mon_role() in ('mj', 'mjplus', 'admin'), false);
$$;

create or replace function public.is_mjplus()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.mon_role() in ('mjplus', 'admin'), false);
$$;

-- Vrai si la personne connectée est MJ référent de ce joueur
create or replace function public.est_referent(joueur uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.referents where joueur_id = joueur and mj_id = auth.uid());
$$;

-- Vrai si la personne connectée peut gérer ce joueur (MJ+ / admin, ou son MJ référent)
create or replace function public.peut_gerer(joueur uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.is_mjplus() or (public.is_staff() and public.est_referent(joueur));
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.mon_role() = 'admin', false);
$$;

-- Crée automatiquement le profil et les coordonnées quand quelqu'un s'inscrit
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.coordonnees (id, email) values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Seul un admin change les rôles, et jamais le sien
create or replace function public.protect_profile()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and new.role is distinct from old.role then
    if not public.is_admin() then
      raise exception 'Seul un administrateur peut changer un rôle';
    end if;
    if new.id = auth.uid() then
      raise exception 'Vous ne pouvez pas changer votre propre rôle';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile();

-- L'email du compte ne se change pas depuis le site
create or replace function public.protect_coordonnees()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    new.email := old.email;
    if not public.is_mjplus() then
      -- seul un MJ+ valide une inscription ; toute modification par le joueur la remet en attente
      if (new.date_naissance, new.telephone, new.urgence_nom, new.urgence_telephone, new.regime, new.sante, new.remarques, new.discord)
         is distinct from
         (old.date_naissance, old.telephone, old.urgence_nom, old.urgence_telephone, old.regime, old.sante, old.remarques, old.discord) then
        new.valide_par := null;
        new.valide_le := null;
      else
        new.valide_par := old.valide_par;
        new.valide_le := old.valide_le;
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_coordonnees on public.coordonnees;
create trigger protect_coordonnees
  before update on public.coordonnees
  for each row execute function public.protect_coordonnees();

alter table public.profiles enable row level security;

drop policy if exists "profil: lecture" on public.profiles;
create policy "profil: lecture" on public.profiles
  for select using (
    id = auth.uid()
    or public.peut_gerer(id)
    or (auth.uid() is not null and role <> 'joueur') -- les noms des organisateurs sont visibles
  );

drop policy if exists "profil: modification" on public.profiles;
create policy "profil: modification" on public.profiles
  for update using (id = auth.uid() or public.is_mjplus());

drop policy if exists "profil: suppression MJ" on public.profiles;
drop policy if exists "profil: suppression admin" on public.profiles;
create policy "profil: suppression admin" on public.profiles
  for delete using (public.is_admin());

alter table public.coordonnees enable row level security;

drop policy if exists "coordonnees: lecture" on public.coordonnees;
create policy "coordonnees: lecture" on public.coordonnees
  for select using (id = auth.uid() or public.is_mjplus());

drop policy if exists "coordonnees: modification" on public.coordonnees;
create policy "coordonnees: modification" on public.coordonnees
  for update using (id = auth.uid() or public.is_mjplus());

alter table public.referents enable row level security;

drop policy if exists "referents: lecture" on public.referents;
drop policy if exists "referents: gestion MJ+" on public.referents;
create policy "referents: lecture" on public.referents
  for select using (joueur_id = auth.uid() or mj_id = auth.uid() or public.is_mjplus());
create policy "referents: gestion MJ+" on public.referents
  for all using (public.is_mjplus()) with check (public.is_mjplus());

-- ---------- Événement (une seule ligne, aussi le contenu du site public) ----------
create table if not exists public.evenement (
  id int primary key default 1 check (id = 1),
  nom text,
  sous_titre text,
  date_debut date,
  date_fin date,
  lieu text,
  presentation text,
  infos_pratiques text,
  updated_at timestamptz not null default now()
);

insert into public.evenement (id, nom, sous_titre, presentation)
values (1, 'Chronophages', 'GN SF temporelle et post-apo',
        'Présentez ici votre GN : l''univers, l''ambiance, ce qui attend les joueurs.')
on conflict (id) do nothing;

alter table public.evenement enable row level security;

drop policy if exists "evenement: lecture publique" on public.evenement;
create policy "evenement: lecture publique" on public.evenement
  for select using (true);

drop policy if exists "evenement: modification MJ" on public.evenement;
drop policy if exists "evenement: modification MJ+" on public.evenement;
create policy "evenement: modification MJ+" on public.evenement
  for update using (public.is_mjplus());

-- ---------- Annonces ----------
create table if not exists public.annonces (
  id uuid primary key default gen_random_uuid(),
  titre text not null,
  contenu text not null,
  created_at timestamptz not null default now()
);

alter table public.annonces enable row level security;

drop policy if exists "annonces: lecture joueurs" on public.annonces;
create policy "annonces: lecture joueurs" on public.annonces
  for select to authenticated using (true);

drop policy if exists "annonces: gestion MJ" on public.annonces;
drop policy if exists "annonces: gestion MJ+" on public.annonces;
create policy "annonces: gestion MJ+" on public.annonces
  for all using (public.is_mjplus()) with check (public.is_mjplus());

-- ---------- Archétypes et compétences ----------
alter table public.evenement add column if not exists points_competences int not null default 10;

create table if not exists public.archetypes (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.competences (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  description text,
  effet text,
  cout int not null default 1 check (cout >= 0),
  -- vide = compétence générale, sinon réservée à cet archétype
  archetype_id uuid references public.archetypes(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.competences add column if not exists prerequis_id uuid references public.competences(id) on delete set null;

alter table public.archetypes enable row level security;
alter table public.competences enable row level security;

drop policy if exists "archetypes: lecture" on public.archetypes;
drop policy if exists "archetypes: gestion MJ+" on public.archetypes;
create policy "archetypes: lecture" on public.archetypes for select to authenticated using (true);
create policy "archetypes: gestion MJ+" on public.archetypes
  for all using (public.is_mjplus()) with check (public.is_mjplus());

drop policy if exists "competences: lecture" on public.competences;
drop policy if exists "competences: gestion MJ+" on public.competences;
create policy "competences: lecture" on public.competences for select to authenticated using (true);
create policy "competences: gestion MJ+" on public.competences
  for all using (public.is_mjplus()) with check (public.is_mjplus());

-- Exemples de départ (seulement si les tables sont vides)
do $$
declare guide uuid; genea uuid;
begin
  if not exists (select 1 from public.archetypes) then
    insert into public.archetypes (nom, description) values
      ('Guide', 'Capte des fragments du passé ou du futur. Chaque vision coûte des années de vie.')
      returning id into guide;
    insert into public.archetypes (nom, description) values
      ('Généalogue', 'Reconstitue les lignées pour savoir de quels ancêtres dépend l''existence de chacun.')
      returning id into genea;
    insert into public.competences (nom, cout, archetype_id, description, effet) values
      ('Survie en milieu instable', 1, null, 'Sait se déplacer dans les bulles temporelles sans perdre pied.', 'Peut traverser une bulle instable en annonçant « Ancré » sans subir de désorientation.'),
      ('Fouille d''anomalie', 1, null, 'Repère ce qui n''est pas à sa place dans une époque.', 'Peut fouiller une anomalie (1 minute de RP) et recevoir la carte indice associée.'),
      ('Premiers secours', 2, null, 'Connaît les gestes qui maintiennent quelqu''un en vie.', 'Stabilise un personnage à terre en 1 minute de RP : il ne bascule pas dans le Chaos tant qu''on le soigne.'),
      ('Combat rapproché', 2, null, 'Entraîné au combat au corps à corps.', 'Peut utiliser les armes de mêlée longues et bloquer avec un bouclier.'),
      ('Mémoire tenace', 2, null, 'Ses souvenirs résistent au temps qui se défait.', 'Lors d''une instance de récupération de son fantôme, l''équipe gagne 2 minutes de recherche.'),
      ('Regard fixe', 3, null, 'Sait soutenir le regard des Chronophages.', 'Une fois par instance, en fixant un Chronophage dans les yeux et en annonçant « Figé », l''immobilise 10 secondes.'),
      ('Vision du passé', 3, guide, 'Perçoit l''histoire d''un objet, d''un lieu ou d''une anomalie.', 'Une fois par jour, touche une cible et demande à un orga une vision de son passé. Coûte des années de vie (coût inconnu du joueur).'),
      ('Écho du futur', 4, guide, 'Entrevoit un fragment de ce qui va arriver.', 'Une fois par GN, reçoit d''un orga un fragment de futur. Coûte beaucoup d''années de vie.'),
      ('Lecture de lignée', 3, genea, 'Sait croiser les indices généalogiques.', 'En réunissant les 3 cartes d''un trio (joueur, ascendant, position), peut placer un ascendant dans l''arbre d''un PJ.'),
      ('Ancrage de lignée', 4, genea, 'Peut sceller une lignée complète sur la fresque.', 'Une fois un arbre complété, le reporte sur la fresque : ses ascendants primordiaux sont protégés. Coûte des années de vie.');
    -- quelques prérequis d'exemple
    update public.competences c set prerequis_id = p.id from public.competences p
      where (c.nom, p.nom) in (('Mémoire tenace', 'Premiers secours'), ('Écho du futur', 'Vision du passé'), ('Ancrage de lignée', 'Lecture de lignée'));
  end if;
end $$;

-- ---------- Personnages (un par joueur) ----------
create table if not exists public.personnages (
  id uuid primary key default gen_random_uuid(),
  joueur_id uuid not null unique references public.profiles(id) on delete cascade,
  nom text,
  groupe text,
  concept text,
  ancre text,
  description text,
  competences jsonb not null default '[]'::jsonb,
  statut text not null default 'brouillon' check (statut in ('brouillon', 'soumis', 'valide')),
  commentaire_mj text,
  updated_at timestamptz not null default now()
);

alter table public.personnages add column if not exists archetype_id uuid references public.archetypes(id) on delete set null;
alter table public.personnages add column if not exists valide_referent_par uuid references public.profiles(id) on delete set null;
alter table public.personnages add column if not exists valide_referent_le timestamptz;
alter table public.personnages add column if not exists valide_mjplus_par uuid references public.profiles(id) on delete set null;
alter table public.personnages add column if not exists valide_mjplus_le timestamptz;

-- Contrôle commun aux doubles validations (perso et BG)
create or replace function public.controle_validations(
  joueur uuid,
  ancien_ref timestamptz, nouveau_ref timestamptz,
  ancien_plus timestamptz, nouveau_plus timestamptz
) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if nouveau_ref is not null and ancien_ref is null and not public.est_referent(joueur) then
    raise exception 'Seul un MJ référent de ce joueur peut donner la validation « référent »';
  end if;
  if nouveau_plus is not null and ancien_plus is null and not public.is_mjplus() then
    raise exception 'Seul un MJ+ peut donner la validation « MJ+ »';
  end if;
  if ((ancien_ref is not null and nouveau_ref is null) or (ancien_plus is not null and nouveau_plus is null))
     and not public.peut_gerer(joueur) then
    raise exception 'Vous ne pouvez pas retirer cette validation';
  end if;
end;
$$;

-- Règles de la fiche perso :
--  - le joueur ne choisit pas son archétype et ne valide pas sa fiche ;
--  - dès qu'une validation est donnée, la fiche est verrouillée pour le joueur ;
--  - « Fiche PJ validée » = validée par un MJ référent ET par un MJ+ ;
--  - compétences autorisées pour l'archétype et dans le budget de points
--    (seuls les MJ+ peuvent dépasser le budget).
create or replace function public.protect_personnage()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  ids uuid[];
  nb_ok int;
  total int;
  budget int;
  joueur boolean := auth.uid() is not null and not public.is_staff();
begin
  if auth.uid() is null then
    new.updated_at := now();
    return new;
  end if;

  if joueur then
    if tg_op = 'UPDATE' and (old.statut = 'valide' or old.valide_referent_le is not null or old.valide_mjplus_le is not null) then
      raise exception 'Votre fiche est en cours de validation ou validée par les MJ : elle ne peut plus être modifiée.';
    end if;
    if tg_op = 'INSERT' then
      new.commentaire_mj := null;
      new.archetype_id := null;
      new.valide_referent_par := null; new.valide_referent_le := null;
      new.valide_mjplus_par := null; new.valide_mjplus_le := null;
    else
      new.commentaire_mj := old.commentaire_mj;
      new.archetype_id := old.archetype_id;
      new.valide_referent_par := old.valide_referent_par; new.valide_referent_le := old.valide_referent_le;
      new.valide_mjplus_par := old.valide_mjplus_par; new.valide_mjplus_le := old.valide_mjplus_le;
    end if;
  else
    perform public.controle_validations(
      new.joueur_id,
      case when tg_op = 'UPDATE' then old.valide_referent_le end, new.valide_referent_le,
      case when tg_op = 'UPDATE' then old.valide_mjplus_le end, new.valide_mjplus_le);
  end if;

  -- statut calculé à partir des deux validations
  if new.valide_referent_le is not null and new.valide_mjplus_le is not null then
    new.statut := 'valide';
  elsif new.statut = 'valide' then
    new.statut := 'soumis';
  end if;

  select coalesce(array_agg(distinct x::uuid), '{}') into ids
    from jsonb_array_elements_text(coalesce(new.competences, '[]'::jsonb)) x;
  select count(*), coalesce(sum(c.cout), 0) into nb_ok, total
    from public.competences c
    where c.id = any(ids) and (c.archetype_id is null or c.archetype_id = new.archetype_id);
  if joueur and nb_ok <> coalesce(array_length(ids, 1), 0) then
    raise exception 'Une compétence choisie n''est pas disponible pour votre archétype';
  end if;
  -- prérequis : chaque compétence qui en demande une autre doit l'avoir avec elle
  if exists (
    select 1 from public.competences c
    where c.id = any(ids) and c.prerequis_id is not null and not (c.prerequis_id = any(ids))
  ) then
    raise exception 'Une compétence choisie demande une compétence préalable que vous n''avez pas';
  end if;
  select coalesce(points_competences, 10) into budget from public.evenement where id = 1;
  if total > coalesce(budget, 10) and not public.is_mjplus() then
    raise exception 'Trop de points dépensés (% sur %). Seul un MJ+ peut dépasser le budget.', total, budget;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_personnage on public.personnages;
create trigger protect_personnage
  before insert or update on public.personnages
  for each row execute function public.protect_personnage();

alter table public.personnages enable row level security;

drop policy if exists "perso: lecture" on public.personnages;
create policy "perso: lecture" on public.personnages
  for select using (joueur_id = auth.uid() or public.peut_gerer(joueur_id));

drop policy if exists "perso: création" on public.personnages;
create policy "perso: création" on public.personnages
  for insert with check (joueur_id = auth.uid() or public.peut_gerer(joueur_id));

drop policy if exists "perso: modification" on public.personnages;
create policy "perso: modification" on public.personnages
  for update using (joueur_id = auth.uid() or public.peut_gerer(joueur_id));

drop policy if exists "perso: suppression MJ" on public.personnages;
drop policy if exists "perso: suppression MJ+" on public.personnages;
create policy "perso: suppression MJ+" on public.personnages
  for delete using (public.is_mjplus());

-- ---------- Fiche secrète MJ (invisible pour le joueur) ----------
create table if not exists public.secrets_mj (
  joueur_id uuid primary key references public.profiles(id) on delete cascade,
  annees_vie int,
  traits_secrets text,
  notes text,
  updated_at timestamptz not null default now()
);

alter table public.secrets_mj add column if not exists note_points text;

alter table public.secrets_mj enable row level security;

drop policy if exists "secrets: MJ uniquement" on public.secrets_mj;
drop policy if exists "secrets: lecture MJ" on public.secrets_mj;
drop policy if exists "secrets: ajout MJ" on public.secrets_mj;
drop policy if exists "secrets: modification MJ" on public.secrets_mj;
drop policy if exists "secrets: suppression MJ+" on public.secrets_mj;
create policy "secrets: lecture MJ" on public.secrets_mj for select using (public.peut_gerer(joueur_id));
create policy "secrets: ajout MJ" on public.secrets_mj for insert with check (public.peut_gerer(joueur_id));
create policy "secrets: modification MJ" on public.secrets_mj for update using (public.peut_gerer(joueur_id));
create policy "secrets: suppression MJ+" on public.secrets_mj for delete using (public.is_mjplus());

-- ---------- BG (fichiers fournis par les MJ à chaque joueur) ----------
create table if not exists public.bg_fichiers (
  id uuid primary key default gen_random_uuid(),
  joueur_id uuid not null references public.profiles(id) on delete cascade,
  nom text not null,
  chemin text not null,
  created_at timestamptz not null default now()
);

alter table public.bg_fichiers add column if not exists valide_referent_par uuid references public.profiles(id) on delete set null;
alter table public.bg_fichiers add column if not exists valide_referent_le timestamptz;
alter table public.bg_fichiers add column if not exists valide_mjplus_par uuid references public.profiles(id) on delete set null;
alter table public.bg_fichiers add column if not exists valide_mjplus_le timestamptz;

create or replace function public.protect_bg()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null then
    perform public.controle_validations(
      new.joueur_id,
      case when tg_op = 'UPDATE' then old.valide_referent_le end, new.valide_referent_le,
      case when tg_op = 'UPDATE' then old.valide_mjplus_le end, new.valide_mjplus_le);
  end if;
  return new;
end;
$$;

drop trigger if exists protect_bg on public.bg_fichiers;
create trigger protect_bg
  before insert or update on public.bg_fichiers
  for each row execute function public.protect_bg();

-- Un BG est visible par le joueur seulement après la double validation
create or replace function public.bg_visible(chemin_fichier text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.bg_fichiers
    where chemin = chemin_fichier and joueur_id = auth.uid()
      and valide_referent_le is not null and valide_mjplus_le is not null
  );
$$;

alter table public.bg_fichiers enable row level security;

drop policy if exists "bg: lecture" on public.bg_fichiers;
drop policy if exists "bg: gestion MJ" on public.bg_fichiers;
drop policy if exists "bg: ajout MJ" on public.bg_fichiers;
drop policy if exists "bg: suppression MJ+" on public.bg_fichiers;
drop policy if exists "bg: validation" on public.bg_fichiers;
create policy "bg: lecture" on public.bg_fichiers
  for select using (
    public.peut_gerer(joueur_id)
    or (joueur_id = auth.uid() and valide_referent_le is not null and valide_mjplus_le is not null)
  );
create policy "bg: ajout MJ" on public.bg_fichiers
  for insert with check (public.peut_gerer(joueur_id));
create policy "bg: validation" on public.bg_fichiers
  for update using (public.peut_gerer(joueur_id));
create policy "bg: suppression MJ+" on public.bg_fichiers
  for delete using (public.is_mjplus());

-- ---------- Documents de jeu publics ----------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  titre text not null,
  description text,
  nom text not null,
  chemin text not null,
  created_at timestamptz not null default now()
);

alter table public.documents enable row level security;

drop policy if exists "documents: lecture publique" on public.documents;
drop policy if exists "documents: gestion MJ" on public.documents;
drop policy if exists "documents: ajout MJ" on public.documents;
drop policy if exists "documents: suppression MJ+" on public.documents;
create policy "documents: lecture publique" on public.documents for select using (true);
create policy "documents: ajout MJ" on public.documents for insert with check (public.is_staff());
create policy "documents: suppression MJ+" on public.documents for delete using (public.is_mjplus());

-- ---------- Espace privé des MJ (lore, logistique, BG de travail...) ----------
create table if not exists public.mj_fichiers (
  id uuid primary key default gen_random_uuid(),
  categorie text not null default 'Autre',
  titre text not null,
  description text,
  nom text not null,
  chemin text not null,
  auteur text,
  created_at timestamptz not null default now()
);

alter table public.mj_fichiers enable row level security;

drop policy if exists "fichiers MJ: MJ uniquement" on public.mj_fichiers;
drop policy if exists "fichiers MJ: lecture" on public.mj_fichiers;
drop policy if exists "fichiers MJ: ajout" on public.mj_fichiers;
drop policy if exists "fichiers MJ: suppression MJ+" on public.mj_fichiers;
create policy "fichiers MJ: lecture" on public.mj_fichiers for select using (public.is_staff());
create policy "fichiers MJ: ajout" on public.mj_fichiers for insert with check (public.is_staff());
create policy "fichiers MJ: suppression MJ+" on public.mj_fichiers for delete using (public.is_mjplus());

-- ---------- Espaces de fichiers (Storage) ----------
insert into storage.buckets (id, name, public) values ('bg', 'bg', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('documents', 'documents', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('mj', 'mj', false) on conflict (id) do nothing;

-- BG : rangés dans un dossier par joueur (<id du joueur>/fichier.pdf)
drop policy if exists "fichiers bg: lecture" on storage.objects;
drop policy if exists "fichiers bg: ajout MJ" on storage.objects;
drop policy if exists "fichiers bg: suppression MJ" on storage.objects;
drop policy if exists "fichiers bg: suppression MJ+" on storage.objects;
create policy "fichiers bg: lecture" on storage.objects
  for select using (
    bucket_id = 'bg'
    and (public.peut_gerer(((storage.foldername(name))[1])::uuid) or public.bg_visible(name))
  );
create policy "fichiers bg: ajout MJ" on storage.objects
  for insert with check (bucket_id = 'bg' and public.peut_gerer(((storage.foldername(name))[1])::uuid));
create policy "fichiers bg: suppression MJ+" on storage.objects
  for delete using (bucket_id = 'bg' and public.is_mjplus());

drop policy if exists "fichiers documents: ajout MJ" on storage.objects;
drop policy if exists "fichiers documents: suppression MJ" on storage.objects;
drop policy if exists "fichiers documents: suppression MJ+" on storage.objects;
create policy "fichiers documents: ajout MJ" on storage.objects
  for insert with check (bucket_id = 'documents' and public.is_staff());
create policy "fichiers documents: suppression MJ+" on storage.objects
  for delete using (bucket_id = 'documents' and public.is_mjplus());

drop policy if exists "fichiers mj: MJ uniquement" on storage.objects;
drop policy if exists "fichiers mj: lecture" on storage.objects;
drop policy if exists "fichiers mj: ajout" on storage.objects;
drop policy if exists "fichiers mj: suppression MJ+" on storage.objects;
create policy "fichiers mj: lecture" on storage.objects
  for select using (bucket_id = 'mj' and public.is_staff());
create policy "fichiers mj: ajout" on storage.objects
  for insert with check (bucket_id = 'mj' and public.is_staff());
create policy "fichiers mj: suppression MJ+" on storage.objects
  for delete using (bucket_id = 'mj' and public.is_mjplus());

-- ---------- Tâches des joueurs (gérées par les MJ+) ----------
-- verification : comment savoir si c'est fait
--   profil_complet, inscription_validee, fiche_envoyee, fiche_validee, bg_recu : automatique
--   manuelle : le joueur coche lui-même
create table if not exists public.taches (
  id uuid primary key default gen_random_uuid(),
  titre text not null,
  description text,
  verification text not null default 'manuelle'
    check (verification in ('manuelle', 'profil_complet', 'inscription_validee', 'fiche_envoyee', 'fiche_validee', 'bg_recu')),
  echeance date,
  ordre int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.taches_faites (
  tache_id uuid not null references public.taches(id) on delete cascade,
  joueur_id uuid not null references public.profiles(id) on delete cascade,
  fait_le timestamptz not null default now(),
  primary key (tache_id, joueur_id)
);

alter table public.taches enable row level security;
alter table public.taches_faites enable row level security;

drop policy if exists "taches: lecture" on public.taches;
drop policy if exists "taches: gestion MJ+" on public.taches;
create policy "taches: lecture" on public.taches for select to authenticated using (true);
create policy "taches: gestion MJ+" on public.taches
  for all using (public.is_mjplus()) with check (public.is_mjplus());

drop policy if exists "taches faites: lecture" on public.taches_faites;
drop policy if exists "taches faites: cocher" on public.taches_faites;
drop policy if exists "taches faites: décocher" on public.taches_faites;
create policy "taches faites: lecture" on public.taches_faites
  for select using (joueur_id = auth.uid() or public.peut_gerer(joueur_id));
create policy "taches faites: cocher" on public.taches_faites
  for insert with check (joueur_id = auth.uid() or public.peut_gerer(joueur_id));
create policy "taches faites: décocher" on public.taches_faites
  for delete using (joueur_id = auth.uid() or public.peut_gerer(joueur_id));

do $$
begin
  if not exists (select 1 from public.taches) then
    insert into public.taches (ordre, titre, verification, description) values
      (1, 'Compléter mon profil', 'profil_complet', 'Nom, téléphone, contact d''urgence…'),
      (2, 'Faire valider mon inscription', 'inscription_validee', 'Un MJ+ vérifie vos informations.'),
      (3, 'Créer ma fiche et l''envoyer aux MJ', 'fiche_envoyee', 'Choisissez vos compétences puis cliquez sur « Envoyer aux MJ ».'),
      (4, 'Obtenir la validation de ma fiche', 'fiche_validee', 'Votre MJ référent puis un MJ+ valident la fiche.'),
      (5, 'Recevoir mon BG', 'bg_recu', 'Les MJ le déposent dans « Mon BG ».');
  end if;
end $$;

-- ---------- Équipe orga (page publique) ----------
create table if not exists public.equipe (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  role_orga text,
  bio text,
  photo_chemin text,
  ordre int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.equipe enable row level security;

drop policy if exists "equipe: lecture publique" on public.equipe;
drop policy if exists "equipe: gestion MJ+" on public.equipe;
create policy "equipe: lecture publique" on public.equipe for select using (true);
create policy "equipe: gestion MJ+" on public.equipe
  for all using (public.is_mjplus()) with check (public.is_mjplus());

-- ---------- Photos de profil (facultatives) ----------
-- Rangées par joueur (<id>/photo.jpg), visibles par la personne et les MJ qui la gèrent
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;

drop policy if exists "photos: lecture" on storage.objects;
drop policy if exists "photos: ajout" on storage.objects;
drop policy if exists "photos: suppression" on storage.objects;
create policy "photos: lecture" on storage.objects
  for select using (
    bucket_id = 'photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff())
  );
create policy "photos: ajout" on storage.objects
  for insert with check (
    bucket_id = 'photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_mjplus())
  );
create policy "photos: suppression" on storage.objects
  for delete using (
    bucket_id = 'photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_mjplus())
  );

-- ---------- Outils administrateur ----------
-- Liste des comptes avec email, confirmation et dernière connexion
create or replace function public.admin_liste_comptes()
returns table (
  id uuid, email text, role text, prenom text, nom text,
  created_at timestamptz, last_sign_in_at timestamptz, email_confirmed_at timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs';
  end if;
  return query
    select p.id, u.email::text, p.role, p.prenom, p.nom, p.created_at, u.last_sign_in_at, u.email_confirmed_at
    from public.profiles p join auth.users u on u.id = p.id
    order by p.created_at desc;
end;
$$;

revoke execute on function public.admin_liste_comptes() from public, anon;
grant execute on function public.admin_liste_comptes() to authenticated;

-- Suppression d'un compte (le site efface d'abord ses fichiers BG)
create or replace function public.supprimer_compte(cible uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé aux administrateurs';
  end if;
  if cible = auth.uid() then
    raise exception 'Vous ne pouvez pas supprimer votre propre compte';
  end if;
  delete from auth.users where id = cible;
end;
$$;

revoke execute on function public.supprimer_compte(uuid) from public, anon;
grant execute on function public.supprimer_compte(uuid) to authenticated;

-- =====================================================================
--  Pour devenir administrateur : inscrivez-vous sur le site, puis lancez
--  ici (en remplaçant l'email) :
--
--  update public.profiles set role = 'admin'
--  where id = (select id from auth.users where email = 'votre@email.fr');
-- =====================================================================
