-- =====================================================================
--  Base de données du site du GN (à coller dans Supabase > SQL Editor)
--  Crée les tables, les règles de sécurité et les espaces de fichiers.
--  Peut être relancé sans danger après une mise à jour du site.
--
--  Rôles :
--   joueur : voit et modifie ses propres données
--   mj     : voit les persos, ajoute des documents et des BG,
--            ne voit pas les infos personnelles, ne supprime rien,
--            ne publie pas d'annonces, ne modifie pas l'événement
--   mjplus : tout ce que fait un MJ + infos personnelles, suppressions,
--            annonces, réglages de l'événement
--   admin  : tout ce que fait un MJ+ + gestion des comptes (rôles, suppression)
-- =====================================================================

-- ---------- Profils (nom et rôle, visibles par les organisateurs) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'joueur',
  prenom text,
  nom text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
  for select using (id = auth.uid() or public.is_staff());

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

-- Un joueur ne peut pas valider lui-même son perso ni écrire le message MJ
create or replace function public.protect_personnage()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    if new.statut = 'valide' and (tg_op = 'INSERT' or old.statut is distinct from 'valide') then
      raise exception 'Seul un MJ peut valider un personnage';
    end if;
    if tg_op = 'INSERT' then
      new.commentaire_mj := null;
    else
      new.commentaire_mj := old.commentaire_mj;
      -- un perso validé modifié par le joueur repasse en "soumis"
      if old.statut = 'valide' and new.statut = 'valide' then
        new.statut := 'soumis';
      end if;
    end if;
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
  for select using (joueur_id = auth.uid() or public.is_staff());

drop policy if exists "perso: création" on public.personnages;
create policy "perso: création" on public.personnages
  for insert with check (joueur_id = auth.uid() or public.is_staff());

drop policy if exists "perso: modification" on public.personnages;
create policy "perso: modification" on public.personnages
  for update using (joueur_id = auth.uid() or public.is_staff());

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

alter table public.secrets_mj enable row level security;

drop policy if exists "secrets: MJ uniquement" on public.secrets_mj;
drop policy if exists "secrets: lecture MJ" on public.secrets_mj;
drop policy if exists "secrets: ajout MJ" on public.secrets_mj;
drop policy if exists "secrets: modification MJ" on public.secrets_mj;
drop policy if exists "secrets: suppression MJ+" on public.secrets_mj;
create policy "secrets: lecture MJ" on public.secrets_mj for select using (public.is_staff());
create policy "secrets: ajout MJ" on public.secrets_mj for insert with check (public.is_staff());
create policy "secrets: modification MJ" on public.secrets_mj for update using (public.is_staff());
create policy "secrets: suppression MJ+" on public.secrets_mj for delete using (public.is_mjplus());

-- ---------- BG (fichiers fournis par les MJ à chaque joueur) ----------
create table if not exists public.bg_fichiers (
  id uuid primary key default gen_random_uuid(),
  joueur_id uuid not null references public.profiles(id) on delete cascade,
  nom text not null,
  chemin text not null,
  created_at timestamptz not null default now()
);

alter table public.bg_fichiers enable row level security;

drop policy if exists "bg: lecture" on public.bg_fichiers;
drop policy if exists "bg: gestion MJ" on public.bg_fichiers;
drop policy if exists "bg: ajout MJ" on public.bg_fichiers;
drop policy if exists "bg: suppression MJ+" on public.bg_fichiers;
create policy "bg: lecture" on public.bg_fichiers
  for select using (joueur_id = auth.uid() or public.is_staff());
create policy "bg: ajout MJ" on public.bg_fichiers
  for insert with check (public.is_staff());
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
    and (public.is_staff() or (storage.foldername(name))[1] = auth.uid()::text)
  );
create policy "fichiers bg: ajout MJ" on storage.objects
  for insert with check (bucket_id = 'bg' and public.is_staff());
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
