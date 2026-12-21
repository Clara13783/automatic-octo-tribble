-- cinéstar, partie 1 : entrée dans le groupe et accueil.
-- À coller dans Supabase > SQL Editor, puis « Run ».
-- On peut relancer ce script sans perdre de données.
-- La dernière ligne affiche le code d'invitation du groupe.

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tables ----------
create table if not exists public.groupe (
  id int primary key default 1 check (id = 1),
  invitation text not null default encode(extensions.gen_random_bytes(16), 'hex'),
  places int not null default 4
);
insert into public.groupe (id) values (1) on conflict do nothing;

create table if not exists public.membres (
  id uuid primary key default gen_random_uuid(),
  prenom text not null check (char_length(prenom) between 1 and 20),
  photo text,
  cree_le timestamptz not null default now()
);
create unique index if not exists membres_prenom on public.membres (lower(prenom));

-- Les codes sont chiffrés et rangés à part : aucun téléphone ne peut les lire.
create table if not exists public.codes (
  membre_id uuid primary key references public.membres on delete cascade,
  empreinte text not null,
  erreurs int not null default 0,
  bloque_jusqua timestamptz
);

-- Quel téléphone appartient à quelle membre.
create table if not exists public.appareils (
  uid uuid primary key,
  membre_id uuid not null references public.membres on delete cascade
);

create table if not exists public.rencontres (
  jour date primary key,
  propose_par uuid references public.membres on delete set null
);

-- Aucune règle de lecture : ces tables ne sont accessibles que par les fonctions ci-dessous.
alter table public.groupe enable row level security;
alter table public.membres enable row level security;
alter table public.codes enable row level security;
alter table public.appareils enable row level security;
alter table public.rencontres enable row level security;
revoke all on public.groupe, public.membres, public.codes, public.appareils, public.rencontres from anon, authenticated;

-- ---------- Fonctions ----------
create or replace function public.mon_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select membre_id from public.appareils where uid = auth.uid()
$$;

create or replace function public.code_correct(p_code text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_code ~ '^[0-9]{6}$' and p_code !~ '^(.)\1{5}$'
    and p_code not in ('123456', '654321', '012345'), false)
$$;

create or replace function public.rejoindre(p_invitation text, p_prenom text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.groupe; v_id uuid; v_prenom text := btrim(coalesce(p_prenom, ''));
begin
  if auth.uid() is null then return jsonb_build_object('erreur', 'Connexion impossible. Réessaie.'); end if;
  select * into g from public.groupe where id = 1 for update;
  if p_invitation is distinct from g.invitation then
    return jsonb_build_object('erreur', 'Ce lien d''invitation n''est pas valable.');
  end if;
  if public.mon_id() is not null then
    return jsonb_build_object('erreur', 'Ce téléphone est déjà dans le groupe.');
  end if;
  if (select count(*) from public.membres) >= g.places then
    return jsonb_build_object('erreur', 'Le groupe est complet.');
  end if;
  if char_length(v_prenom) not between 1 and 20 then
    return jsonb_build_object('erreur', 'Écris ton prénom (20 lettres maximum).');
  end if;
  if not public.code_correct(p_code) then
    return jsonb_build_object('erreur', 'Choisis 6 chiffres moins faciles à deviner.');
  end if;
  if exists (select 1 from public.membres where lower(prenom) = lower(v_prenom)) then
    return jsonb_build_object('erreur', 'Ce prénom est déjà pris dans le groupe.');
  end if;
  insert into public.membres (prenom) values (v_prenom) returning id into v_id;
  insert into public.codes (membre_id, empreinte)
    values (v_id, extensions.crypt(p_code, extensions.gen_salt('bf', 8)));
  insert into public.appareils (uid, membre_id) values (auth.uid(), v_id);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- 5 erreurs de suite bloquent le prénom pendant 15 minutes.
create or replace function public.connexion(p_prenom text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.codes;
begin
  if auth.uid() is null then return jsonb_build_object('erreur', 'Connexion impossible. Réessaie.'); end if;
  select k.* into c from public.codes k join public.membres m on m.id = k.membre_id
    where lower(m.prenom) = lower(btrim(coalesce(p_prenom, ''))) for update of k;
  if c.membre_id is null then
    return jsonb_build_object('erreur', 'Prénom ou code incorrect.');
  end if;
  if c.bloque_jusqua > now() then
    return jsonb_build_object('erreur', 'Trop d''essais. Réessaie dans 15 minutes.');
  end if;
  if extensions.crypt(coalesce(p_code, ''), c.empreinte) <> c.empreinte then
    update public.codes set
      erreurs = case when erreurs >= 4 then 0 else erreurs + 1 end,
      bloque_jusqua = case when erreurs >= 4 then now() + interval '15 minutes' end
      where membre_id = c.membre_id;
    return jsonb_build_object('erreur', 'Prénom ou code incorrect.');
  end if;
  update public.codes set erreurs = 0, bloque_jusqua = null where membre_id = c.membre_id;
  insert into public.appareils (uid, membre_id) values (auth.uid(), c.membre_id)
    on conflict (uid) do update set membre_id = excluded.membre_id;
  return jsonb_build_object('ok', true, 'id', c.membre_id);
end $$;

-- Tout ce que l'accueil affiche. Renvoie null si on n'est pas du groupe.
create or replace function public.mon_etat(p_aujourdhui date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.mon_id() is null then null else jsonb_build_object(
    'moi', public.mon_id(),
    'membres', (select jsonb_agg(jsonb_build_object('id', id, 'prenom', prenom, 'photo', photo) order by cree_le) from public.membres),
    'places', (select places from public.groupe),
    'invitation', (select invitation from public.groupe where places > (select count(*) from public.membres)),
    'prochaine', (select jsonb_build_object('jour', r.jour, 'par', m.prenom) from public.rencontres r
      left join public.membres m on m.id = r.propose_par where r.jour >= p_aujourdhui order by r.jour limit 1),
    'derniere', (select max(jour) from public.rencontres where jour < p_aujourdhui)
  ) end
$$;

-- Une date à venir remplace la prochaine ; une date passée corrige « la dernière fois ».
create or replace function public.choisir_date(p_jour date, p_aujourdhui date) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if public.mon_id() is null then return jsonb_build_object('erreur', 'Tu n''es pas connectée.'); end if;
  if p_jour is null or p_aujourdhui is null or p_jour > p_aujourdhui + 3650 or p_jour < p_aujourdhui - 36500
     or abs(p_aujourdhui - current_date) > 1 then
    return jsonb_build_object('erreur', 'Cette date n''est pas valable.');
  end if;
  if p_jour >= p_aujourdhui then
    delete from public.rencontres where jour >= p_aujourdhui;
  else
    delete from public.rencontres where jour > p_jour and jour < p_aujourdhui;
  end if;
  insert into public.rencontres (jour, propose_par) values (p_jour, public.mon_id())
    on conflict (jour) do update set propose_par = excluded.propose_par;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.annuler_date(p_aujourdhui date) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if public.mon_id() is null then return jsonb_build_object('erreur', 'Tu n''es pas connectée.'); end if;
  if p_aujourdhui is null or abs(p_aujourdhui - current_date) > 1 then
    return jsonb_build_object('erreur', 'Cette date n''est pas valable.');
  end if;
  delete from public.rencontres where jour >= p_aujourdhui;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.changer_photo(p_chemin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if public.mon_id() is null or p_chemin is null or p_chemin not like 'profils/' || public.mon_id() || '/%' then
    return jsonb_build_object('erreur', 'Photo refusée.');
  end if;
  update public.membres set photo = p_chemin where id = public.mon_id();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.quitter_appareil() returns void
language sql security definer set search_path = '' as $$
  delete from public.appareils where uid = auth.uid()
$$;

-- Code oublié ? Seulement ici, dans le SQL Editor :
--   select public.reinitialiser_code('Prénom', '482913');
create or replace function public.reinitialiser_code(p_prenom text, p_code text) returns text
language plpgsql set search_path = '' as $$
begin
  if not public.code_correct(p_code) then return 'Il faut 6 chiffres, pas trop faciles.'; end if;
  update public.codes set empreinte = extensions.crypt(p_code, extensions.gen_salt('bf', 8)), erreurs = 0, bloque_jusqua = null
    where membre_id = (select id from public.membres where lower(prenom) = lower(btrim(p_prenom)));
  return case when found then 'Nouveau code enregistré.' else 'Prénom introuvable.' end;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.mon_id(), public.rejoindre(text, text, text), public.connexion(text, text),
  public.mon_etat(date), public.choisir_date(date, date), public.annuler_date(date),
  public.changer_photo(text), public.quitter_appareil() to authenticated;

-- ---------- Photos de profil (espace privé) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 5242880, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "cinestar voir les photos" on storage.objects;
create policy "cinestar voir les photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.mon_id() is not null);
drop policy if exists "cinestar envoyer sa photo de profil" on storage.objects;
create policy "cinestar envoyer sa photo de profil" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = 'profils'
    and (storage.foldername(name))[2] = public.mon_id()::text);

-- ---------- Ton code d'invitation ----------
select invitation as code_invitation from public.groupe;
