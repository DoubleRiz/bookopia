-- Un modèle de livre comporte des gabarits : sa couverture, sa 4e et les intérieurs que le moteur
-- peut choisir. La table modele_gabarit porte ce seul lien. Elle remplace la colonne famille,
-- sur gabarit et sur modele_livre, qui faisait deviner les intérieurs, et les deux clés
-- gabarit_couverture_id et gabarit_quatrieme_id de modele_livre.
-- Plusieurs à plusieurs : le Livre vierge reprend les gabarits du modèle Généreux.
--
-- Le rôle d'un gabarit dit ce qu'il est pour le modèle. « Une couverture et une 4e par modèle »
-- n'est plus garanti par une colonne non nulle : creer_projet le vérifie.
-- changer_gabarit n'est pas touchée : le choix manuel accepte tout gabarit intérieur actif.

create table public.modele_gabarit (
  modele_livre_id uuid not null references public.modele_livre (id) on delete cascade,
  gabarit_id uuid not null references public.gabarit (id) on delete restrict,
  primary key (modele_livre_id, gabarit_id)
);

-- La clé primaire sert la recherche par modèle ; celle-ci, la clé étrangère vers gabarit.
create index modele_gabarit_gabarit_id_idx on public.modele_gabarit (gabarit_id);

-- Les liens que la famille et les deux clés décrivaient, repris tels quels pour une base
-- déjà remplie. À la réinitialisation, la table est vide ici : le seed la remplit.
insert into public.modele_gabarit (modele_livre_id, gabarit_id)
select modele_livre.id, gabarit.id
from public.modele_livre
join public.gabarit on gabarit.famille = modele_livre.famille
where gabarit.role = 'interieur'
union
select id, gabarit_couverture_id from public.modele_livre
union
select id, gabarit_quatrieme_id from public.modele_livre;

drop index public.gabarit_role_famille_idx;

alter table public.gabarit
  drop column famille;

alter table public.modele_livre
  drop column famille,
  drop column gabarit_couverture_id,
  drop column gabarit_quatrieme_id;

-- Catalogue : lu par le Créateur connecté, comme les gabarits. Le visiteur n'en a pas besoin.
-- Supabase accorde par défaut tous les droits sur une nouvelle table : on repart de rien.
revoke all on public.modele_gabarit from anon, authenticated;
grant select on public.modele_gabarit to authenticated;

alter table public.modele_gabarit enable row level security;

create policy "Un créateur voit les gabarits des modèles"
  on public.modele_gabarit for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- creer_projet
-- ---------------------------------------------------------------------------

-- Le modèle est copié dans le projet : le modifier ensuite n'affecte aucun livre existant.
-- Couverture et 4e : les actives que propose le modèle, une de chaque, sinon le modèle est refusé.
-- Les gabarits des intérieures sont choisis par le moteur de gabarits du front ;
-- la fonction vérifie leur nombre, leur rôle et qu'ils sont proposés par le modèle,
-- puis crée tout d'un coup. Un projet sans couverture ni 4e n'existe jamais.
create or replace function public.creer_projet(
  p_titre text,
  p_modele_livre_id uuid,
  p_gabarits_interieurs_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utilisateur_id uuid := auth.uid();
  v_titre text := btrim(p_titre);
  v_modele public.modele_livre;
  v_nombre_recus integer := coalesce(cardinality(p_gabarits_interieurs_ids), 0);
  v_nombre_conformes integer;
  v_couverture_id uuid;
  v_quatrieme_id uuid;
  v_projet_id uuid;
begin
  if v_utilisateur_id is null then
    raise exception 'introuvable' using detail = 'Aucun Créateur connecté';
  end if;

  if v_titre is null or v_titre = '' then
    raise exception 'invalide' using detail = 'Le titre est obligatoire';
  end if;

  select * into v_modele
  from public.modele_livre
  where id = p_modele_livre_id
    and actif;

  if not found then
    raise exception 'introuvable' using detail = 'Modèle de livre introuvable';
  end if;

  -- Aucune ligne, donc null, quand le modèle en propose zéro ou plusieurs.
  -- Seuls les actifs comptent : on remplace une couverture en désactivant l'ancienne.
  select (array_agg(gabarit.id))[1] into v_couverture_id
  from public.modele_gabarit
  join public.gabarit on gabarit.id = modele_gabarit.gabarit_id
  where modele_gabarit.modele_livre_id = v_modele.id
    and gabarit.role = 'couverture'
    and gabarit.actif
  having count(*) = 1;

  select (array_agg(gabarit.id))[1] into v_quatrieme_id
  from public.modele_gabarit
  join public.gabarit on gabarit.id = modele_gabarit.gabarit_id
  where modele_gabarit.modele_livre_id = v_modele.id
    and gabarit.role = 'quatrieme'
    and gabarit.actif
  having count(*) = 1;

  if v_couverture_id is null or v_quatrieme_id is null then
    raise exception 'invalide'
      using detail = format('Le modèle %s doit proposer une couverture et une 4e, une de chaque',
                            v_modele.nom);
  end if;

  if v_nombre_recus <> v_modele.nombre_doubles_pages_depart then
    raise exception 'invalide'
      using detail = format('Le modèle demande %s doubles pages intérieures, %s reçues',
                            v_modele.nombre_doubles_pages_depart, v_nombre_recus);
  end if;

  -- unnest garde les répétitions : un même gabarit peut servir plusieurs fois.
  select count(*) into v_nombre_conformes
  from unnest(p_gabarits_interieurs_ids) as choisi (id)
  join public.gabarit on gabarit.id = choisi.id
  join public.modele_gabarit on modele_gabarit.gabarit_id = gabarit.id
                            and modele_gabarit.modele_livre_id = v_modele.id
  where gabarit.actif
    and gabarit.role = 'interieur';

  if v_nombre_conformes <> v_nombre_recus then
    raise exception 'invalide'
      using detail = format('Les gabarits intérieurs doivent être actifs et proposés par le modèle %s',
                            v_modele.nom);
  end if;

  insert into public.projet (utilisateur_id, titre, theme_id, modele_origine_id)
  values (v_utilisateur_id, v_titre, v_modele.theme_id, v_modele.id)
  returning id into v_projet_id;

  perform public.creer_double_page(v_projet_id, 'couverture', v_couverture_id, null);

  for v_rang in 1 .. v_nombre_recus loop
    perform public.creer_double_page(v_projet_id, 'interieur', p_gabarits_interieurs_ids[v_rang], v_rang);
  end loop;

  perform public.creer_double_page(v_projet_id, 'quatrieme', v_quatrieme_id, null);

  return v_projet_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- inserer_double_page
-- ---------------------------------------------------------------------------

-- Insère une intérieure au rang demandé ; les suivantes reculent d'un rang.
-- Le gabarit doit être proposé par le modèle d'origine du livre, comme pour composer_livre.
-- creer_double_page vérifie déjà qu'il est actif et de rôle interieur.
create or replace function public.inserer_double_page(
  p_projet_id uuid,
  p_gabarit_id uuid,
  p_position integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre integer;
  v_modele_id uuid;
begin
  perform public.verrouiller_projet(p_projet_id);

  select modele_origine_id into v_modele_id
  from public.projet
  where id = p_projet_id;

  if v_modele_id is null then
    raise exception 'invalide'
      using detail = 'Le modèle d''origine du livre a disparu : ses gabarits sont inconnus';
  end if;

  if not exists (
    select 1 from public.modele_gabarit
    where modele_livre_id = v_modele_id
      and gabarit_id = p_gabarit_id
  ) then
    raise exception 'invalide'
      using detail = 'Le gabarit doit être proposé par le modèle d''origine du livre';
  end if;

  select count(*) into v_nombre
  from public.double_page
  where projet_id = p_projet_id
    and role = 'interieur';

  if p_position is null or p_position < 1 or p_position > v_nombre + 1 then
    raise exception 'invalide'
      using detail = format('Position %s hors de 1..%s', p_position, v_nombre + 1);
  end if;

  update public.double_page
  set position = position + 1
  where projet_id = p_projet_id
    and role = 'interieur'
    and position >= p_position;

  return public.creer_double_page(p_projet_id, 'interieur', p_gabarit_id, p_position);
end;
$$;

-- ---------------------------------------------------------------------------
-- composer_livre
-- ---------------------------------------------------------------------------

-- Remplace toutes les intérieures du livre par celles demandées, aux rangs 1 à N, et y pose les photos.
-- p_doubles_pages : [{ "gabarit_id": uuid, "poses": [{ "indice": int, "photo_id": uuid }] }, …]
-- Couverture et 4e ne sont pas touchées. Renvoie le nombre d'intérieures créées.
-- Tout est vérifié avant la première écriture ; à la moindre erreur, rien n'est écrit.
create or replace function public.composer_livre(p_projet_id uuid, p_doubles_pages jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_modele_id uuid;
  v_page record;
  v_double_page_id uuid;
begin
  -- Lève « introuvable » si le livre n'est pas au Créateur. Le verrou fait passer un double clic
  -- après le premier : sans lui, deux compositions mêleraient leurs intérieures.
  perform public.verrouiller_projet(p_projet_id);

  if jsonb_typeof(p_doubles_pages) is distinct from 'array'
     or jsonb_array_length(p_doubles_pages) = 0 then
    raise exception 'invalide' using detail = 'Il faut au moins une double page intérieure';
  end if;

  select modele_origine_id into v_modele_id
  from public.projet
  where id = p_projet_id;

  if v_modele_id is null then
    raise exception 'invalide'
      using detail = 'Le modèle d''origine du livre a disparu : ses gabarits sont inconnus';
  end if;

  -- Les doubles pages demandées, numérotées, et leurs poses mises à plat.
  -- Une valeur qui n'est pas un objet ou une liste se lit comme vide : la vérification la refuse.
  create temporary table composition_page on commit drop as
  select page.rang::integer as rang,
         case when jsonb_typeof(page.valeur) = 'object'
              then (page.valeur ->> 'gabarit_id')::uuid end as gabarit_id,
         case when jsonb_typeof(page.valeur -> 'poses') = 'array'
              then page.valeur -> 'poses' else '[]'::jsonb end as poses
  from jsonb_array_elements(p_doubles_pages) with ordinality as page (valeur, rang);

  create temporary table composition_pose on commit drop as
  select composition_page.rang,
         composition_page.gabarit_id,
         (pose.valeur ->> 'indice')::integer as indice,
         (pose.valeur ->> 'photo_id')::uuid as photo_id
  from composition_page
  cross join jsonb_array_elements(composition_page.poses) as pose (valeur);

  if exists (
    select 1
    from composition_page
    where not exists (
      select 1
      from public.gabarit
      join public.modele_gabarit on modele_gabarit.gabarit_id = gabarit.id
      where gabarit.id = composition_page.gabarit_id
        and gabarit.actif
        and gabarit.role = 'interieur'
        and modele_gabarit.modele_livre_id = v_modele_id
    )
  ) then
    raise exception 'invalide'
      using detail = 'Chaque gabarit doit être un intérieur actif proposé par le modèle d''origine du livre';
  end if;

  if exists (
    select 1
    from composition_pose
    join public.gabarit on gabarit.id = composition_pose.gabarit_id
    where not exists (
      select 1 from jsonb_array_elements(gabarit.definition) as cadre (valeur)
      where (cadre.valeur ->> 'indice')::integer = composition_pose.indice
        and cadre.valeur ->> 'nature' = 'photo'
    )
  ) then
    raise exception 'invalide'
      using detail = 'Chaque photo doit viser un cadre photo de son gabarit';
  end if;

  if exists (
    select 1 from composition_pose
    group by rang, indice
    having count(*) > 1
  ) then
    raise exception 'invalide' using detail = 'Deux photos visent le même cadre';
  end if;

  if exists (
    select 1 from composition_pose
    where not exists (
      select 1 from public.photo
      where photo.id = composition_pose.photo_id
        and photo.projet_id = p_projet_id
    )
  ) then
    raise exception 'invalide' using detail = 'Chaque photo doit appartenir au livre';
  end if;

  -- Les emplacements des intérieures partent en cascade ; leurs photos restent dans la réserve.
  delete from public.double_page
  where projet_id = p_projet_id
    and role = 'interieur';

  for v_page in select rang, gabarit_id from composition_page order by rang loop
    v_double_page_id := public.creer_double_page(p_projet_id, 'interieur', v_page.gabarit_id, v_page.rang);

    -- Cadrage neutre : photo centrée, sans zoom. Le Créateur l'ajustera dans l'éditeur.
    update public.emplacement
    set photo_id = composition_pose.photo_id,
        cadrage_x = 0.5,
        cadrage_y = 0.5,
        cadrage_zoom = 1
    from composition_pose
    where composition_pose.rang = v_page.rang
      and emplacement.double_page_id = v_double_page_id
      and emplacement.indice = composition_pose.indice;
  end loop;

  -- Supprimées tout de suite : un second appel dans la même transaction les recréera.
  drop table composition_pose, composition_page;

  return jsonb_array_length(p_doubles_pages);
end;
$$;
