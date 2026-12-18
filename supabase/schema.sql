-- =====================================================================
--  Base de données du site du GN (à coller dans Supabase > SQL Editor)
--  Crée les tables, les règles de sécurité et les espaces de fichiers.
-- =====================================================================

-- ---------- Profils (un par compte) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'joueur' check (role in ('joueur', 'mj')),
  prenom text,
  nom text,
  date_naissance date,
  telephone text,
  urgence_nom text,
  urgence_telephone text,
  regime text,
  sante text,
  remarques text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Vrai si la personne connectée est MJ
create or replace function public.is_mj()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'mj');
$$;

-- Crée automatiquement le profil quand quelqu'un s'inscrit
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un joueur ne peut pas se donner le rôle MJ ni changer son email
create or replace function public.protect_profile()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and not public.is_mj() then
    if new.role is distinct from old.role then
      raise exception 'Seul un MJ peut changer un rôle';
    end if;
    new.email := old.email;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile
  before update on public.profiles
  for each row execute function public.protect_profile();

alter table public.profiles enable row level security;

drop policy if exists "profil: lecture" on public.profiles;
create policy "profil: lecture" on public.profiles
  for select using (id = auth.uid() or public.is_mj());

drop policy if exists "profil: modification" on public.profiles;
create policy "profil: modification" on public.profiles
  for update using (id = auth.uid() or public.is_mj());

drop policy if exists "profil: suppression MJ" on public.profiles;
create policy "profil: suppression MJ" on public.profiles
  for delete using (public.is_mj());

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
values (1, 'Mon GN', 'Un jeu de rôle grandeur nature',
        'Présentez ici votre GN : l''univers, l''ambiance, ce qui attend les joueurs.')
on conflict (id) do nothing;

alter table public.evenement enable row level security;

drop policy if exists "evenement: lecture publique" on public.evenement;
create policy "evenement: lecture publique" on public.evenement
  for select using (true);

drop policy if exists "evenement: modification MJ" on public.evenement;
create policy "evenement: modification MJ" on public.evenement
  for update using (public.is_mj());

-- ---------- Annonces des MJ ----------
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
create policy "annonces: gestion MJ" on public.annonces
  for all using (public.is_mj()) with check (public.is_mj());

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

-- Un joueur ne peut pas valider lui-même son perso ni écrire le commentaire MJ
create or replace function public.protect_personnage()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and not public.is_mj() then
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
  for select using (joueur_id = auth.uid() or public.is_mj());

drop policy if exists "perso: création" on public.personnages;
create policy "perso: création" on public.personnages
  for insert with check (joueur_id = auth.uid() or public.is_mj());

drop policy if exists "perso: modification" on public.personnages;
create policy "perso: modification" on public.personnages
  for update using (joueur_id = auth.uid() or public.is_mj());

drop policy if exists "perso: suppression MJ" on public.personnages;
create policy "perso: suppression MJ" on public.personnages
  for delete using (public.is_mj());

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
create policy "bg: lecture" on public.bg_fichiers
  for select using (joueur_id = auth.uid() or public.is_mj());

drop policy if exists "bg: gestion MJ" on public.bg_fichiers;
create policy "bg: gestion MJ" on public.bg_fichiers
  for all using (public.is_mj()) with check (public.is_mj());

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
create policy "documents: lecture publique" on public.documents
  for select using (true);

drop policy if exists "documents: gestion MJ" on public.documents;
create policy "documents: gestion MJ" on public.documents
  for all using (public.is_mj()) with check (public.is_mj());

-- ---------- Espaces de fichiers (Storage) ----------
insert into storage.buckets (id, name, public) values ('bg', 'bg', false)
on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('documents', 'documents', true)
on conflict (id) do nothing;

-- BG : rangés dans un dossier par joueur (<id du joueur>/fichier.pdf)
drop policy if exists "fichiers bg: lecture" on storage.objects;
create policy "fichiers bg: lecture" on storage.objects
  for select using (
    bucket_id = 'bg'
    and (public.is_mj() or (storage.foldername(name))[1] = auth.uid()::text)
  );

drop policy if exists "fichiers bg: ajout MJ" on storage.objects;
create policy "fichiers bg: ajout MJ" on storage.objects
  for insert with check (bucket_id = 'bg' and public.is_mj());

drop policy if exists "fichiers bg: suppression MJ" on storage.objects;
create policy "fichiers bg: suppression MJ" on storage.objects
  for delete using (bucket_id = 'bg' and public.is_mj());

drop policy if exists "fichiers documents: ajout MJ" on storage.objects;
create policy "fichiers documents: ajout MJ" on storage.objects
  for insert with check (bucket_id = 'documents' and public.is_mj());

drop policy if exists "fichiers documents: suppression MJ" on storage.objects;
create policy "fichiers documents: suppression MJ" on storage.objects
  for delete using (bucket_id = 'documents' and public.is_mj());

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
create policy "fichiers MJ: MJ uniquement" on public.mj_fichiers
  for all using (public.is_mj()) with check (public.is_mj());

insert into storage.buckets (id, name, public) values ('mj', 'mj', false)
on conflict (id) do nothing;

drop policy if exists "fichiers mj: MJ uniquement" on storage.objects;
create policy "fichiers mj: MJ uniquement" on storage.objects
  for all using (bucket_id = 'mj' and public.is_mj())
  with check (bucket_id = 'mj' and public.is_mj());

-- ---------- Fiche secrète MJ (invisible pour le joueur) ----------
-- Ex. : années de vie restantes, traits secrets, anomalie temporelle...
create table if not exists public.secrets_mj (
  joueur_id uuid primary key references public.profiles(id) on delete cascade,
  annees_vie int,
  traits_secrets text,
  notes text,
  updated_at timestamptz not null default now()
);

alter table public.secrets_mj enable row level security;

drop policy if exists "secrets: MJ uniquement" on public.secrets_mj;
create policy "secrets: MJ uniquement" on public.secrets_mj
  for all using (public.is_mj()) with check (public.is_mj());

-- ---------- Suppression d'un compte par un MJ ----------
create or replace function public.supprimer_compte(cible uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_mj() then
    raise exception 'Réservé aux MJ';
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
--  Pour devenir MJ : inscrivez-vous sur le site, puis lancez ici
--  (en remplaçant l'email) :
--
--  update public.profiles set role = 'mj' where email = 'votre@email.fr';
-- =====================================================================
