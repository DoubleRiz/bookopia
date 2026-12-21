-- Catalogue de départ : thèmes, gabarits, modèles de livre.
-- Rejoué par « supabase db reset ». Identifiants fixes : les tests et le front peuvent s'y référer.
--
-- Gabarits intérieurs 01 à 11 et thèmes : docs/design-system.md, sections 14 et 15.
-- Couvertures et 4e : une de chaque par modèle (le Livre vierge reprend celles de Généreux),
-- jamais touchées par la composition. modele_gabarit, en fin de fichier, les rattache.
-- Millimètres, origine en haut à gauche de la double page (420 × 210), fonds perdus exclus.

-- ---------------------------------------------------------------------------
-- Thèmes
-- ---------------------------------------------------------------------------

insert into public.theme (id, nom, palette, bordure_cadre, typographie)
values
  ('00000000-0000-4000-a000-000000000001', 'Classique',
   '{"fond": "#FFFFFF", "texte": "#3E3856"}', null, '{
     "titre": {"police": "EB Garamond", "graisse": 500, "italique": false, "taille_pt": 18},
     "legende": {"police": "EB Garamond", "graisse": 400, "italique": true, "taille_pt": 10},
     "alignement": "centre", "ancrage": "haut", "styles_masques": []
   }'),
  ('00000000-0000-4000-a000-000000000002', 'Moderne',
   '{"fond": "#FFFFFF", "texte": "#1E1B2E"}', null, '{
     "titre": {"police": "Nunito", "graisse": 800, "italique": false, "taille_pt": 18},
     "legende": {"police": "Nunito", "graisse": 400, "italique": false, "taille_pt": 9},
     "alignement": "gauche", "ancrage": "haut", "styles_masques": []
   }'),
  ('00000000-0000-4000-a000-000000000003', 'Carnet',
   '{"fond": "#FFFFFF", "texte": "#2F4A80"}', '{"filet_pt": 0.5}', '{
     "titre": {"police": "Nunito", "graisse": 700, "italique": false, "taille_pt": 15},
     "legende": {"police": "Caveat", "graisse": 600, "italique": false, "taille_pt": 15},
     "alignement": "exterieur", "ancrage": "bas", "styles_masques": []
   }'),
  -- Silence : seul le titre de la page de titre reste visible. Sa légende n'est jamais dessinée,
  -- elle existe pour que toutes les typographies aient la même forme.
  ('00000000-0000-4000-a000-000000000004', 'Silence',
   '{"fond": "#FFFFFF", "texte": "#1E1B2E"}', null, '{
     "titre": {"police": "Nunito", "graisse": 600, "italique": false, "taille_pt": 14},
     "legende": {"police": "Nunito", "graisse": 400, "italique": false, "taille_pt": 9},
     "alignement": "centre", "ancrage": "haut", "styles_masques": ["titre", "legende"]
   }');

-- ---------------------------------------------------------------------------
-- Gabarits intérieurs
-- ---------------------------------------------------------------------------

insert into public.gabarit (id, nom, role, definition)
values
  -- Généreux : une ou deux photos, à fond perdu sur les bords extérieurs
  ('00000000-0000-4000-b000-000000000001', 'Pleine double page', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 0, "y": 0, "largeur": 420, "hauteur": 210}
  ]'),
  ('00000000-0000-4000-b000-000000000002', 'Pleine page et blanc', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 0, "y": 0, "largeur": 200, "hauteur": 210}
  ]'),
  ('00000000-0000-4000-b000-000000000003', 'Deux pleines pages', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 0, "y": 0, "largeur": 200, "hauteur": 210},
    {"indice": 1, "nature": "photo", "x": 220, "y": 0, "largeur": 200, "hauteur": 210}
  ]'),
  -- Rythmé : deux à six photos dans la zone utile
  ('00000000-0000-4000-b000-000000000004', 'Duo horizontal', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 12, "y": 34.5, "largeur": 188, "hauteur": 141},
    {"indice": 1, "nature": "photo", "x": 220, "y": 34.5, "largeur": 188, "hauteur": 141}
  ]'),
  ('00000000-0000-4000-b000-000000000005', 'Trio', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 12, "y": 12, "largeur": 188, "hauteur": 186},
    {"indice": 1, "nature": "photo", "x": 220, "y": 12, "largeur": 188, "hauteur": 88},
    {"indice": 2, "nature": "photo", "x": 220, "y": 110, "largeur": 188, "hauteur": 88}
  ]'),
  ('00000000-0000-4000-b000-000000000006', 'Quatuor', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 84, "y": 13, "largeur": 116, "hauteur": 87},
    {"indice": 1, "nature": "photo", "x": 220, "y": 13, "largeur": 116, "hauteur": 87},
    {"indice": 2, "nature": "photo", "x": 84, "y": 110, "largeur": 116, "hauteur": 87},
    {"indice": 3, "nature": "photo", "x": 220, "y": 110, "largeur": 116, "hauteur": 87}
  ]'),
  ('00000000-0000-4000-b000-000000000007', 'Mosaïque six', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 113, "y": 12, "largeur": 87, "hauteur": 58},
    {"indice": 1, "nature": "photo", "x": 220, "y": 12, "largeur": 87, "hauteur": 58},
    {"indice": 2, "nature": "photo", "x": 113, "y": 76, "largeur": 87, "hauteur": 58},
    {"indice": 3, "nature": "photo", "x": 220, "y": 76, "largeur": 87, "hauteur": 58},
    {"indice": 4, "nature": "photo", "x": 113, "y": 140, "largeur": 87, "hauteur": 58},
    {"indice": 5, "nature": "photo", "x": 220, "y": 140, "largeur": 87, "hauteur": 58}
  ]'),
  -- Raconté : photos et emplacements texte
  ('00000000-0000-4000-b000-000000000008', 'Panoramique et légende', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 0, "y": 0, "largeur": 420, "hauteur": 140},
    {"indice": 1, "nature": "texte", "style": "titre", "x": 15, "y": 155, "largeur": 180, "hauteur": 40},
    {"indice": 2, "nature": "texte", "style": "legende", "x": 225, "y": 155, "largeur": 180, "hauteur": 40}
  ]'),
  ('00000000-0000-4000-b000-000000000009', 'Photo et bloc texte', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 12, "y": 12, "largeur": 188, "hauteur": 186},
    {"indice": 1, "nature": "texte", "style": "titre", "x": 240, "y": 66, "largeur": 150, "hauteur": 22},
    {"indice": 2, "nature": "texte", "style": "legende", "x": 240, "y": 96, "largeur": 150, "hauteur": 48}
  ]'),
  ('00000000-0000-4000-b000-000000000010', 'Page de titre', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 270, "y": 48, "largeur": 90, "hauteur": 90},
    {"indice": 1, "nature": "texte", "style": "titre_page", "x": 240, "y": 150, "largeur": 150, "hauteur": 24}
  ]'),
  ('00000000-0000-4000-b000-000000000011', 'Trio et légendes', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 14, "y": 30, "largeur": 186, "hauteur": 124},
    {"indice": 1, "nature": "photo", "x": 220, "y": 30, "largeur": 89, "hauteur": 124},
    {"indice": 2, "nature": "photo", "x": 319, "y": 30, "largeur": 89, "hauteur": 124},
    {"indice": 3, "nature": "texte", "style": "legende", "x": 15, "y": 162, "largeur": 180, "hauteur": 14},
    {"indice": 4, "nature": "texte", "style": "legende", "x": 225, "y": 162, "largeur": 79, "hauteur": 14},
    {"indice": 5, "nature": "texte", "style": "legende", "x": 319, "y": 162, "largeur": 81, "hauteur": 14}
  ]'),
  -- Miroirs : la même disposition, les pages droite et gauche échangées
  ('00000000-0000-4000-b000-000000000012', 'Pleine page et blanc (miroir)', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 220, "y": 0, "largeur": 200, "hauteur": 210}
  ]'),
  ('00000000-0000-4000-b000-000000000013', 'Trio (miroir)', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 220, "y": 12, "largeur": 188, "hauteur": 186},
    {"indice": 1, "nature": "photo", "x": 12, "y": 12, "largeur": 188, "hauteur": 88},
    {"indice": 2, "nature": "photo", "x": 12, "y": 110, "largeur": 188, "hauteur": 88}
  ]'),
  ('00000000-0000-4000-b000-000000000014', 'Photo et bloc texte (miroir)', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 220, "y": 12, "largeur": 188, "hauteur": 186},
    {"indice": 1, "nature": "texte", "style": "titre", "x": 30, "y": 66, "largeur": 150, "hauteur": 22},
    {"indice": 2, "nature": "texte", "style": "legende", "x": 30, "y": 96, "largeur": 150, "hauteur": 48}
  ]'),
  ('00000000-0000-4000-b000-000000000015', 'Page de titre (miroir)', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 60, "y": 48, "largeur": 90, "hauteur": 90},
    {"indice": 1, "nature": "texte", "style": "titre_page", "x": 30, "y": 150, "largeur": 150, "hauteur": 24}
  ]'),
  ('00000000-0000-4000-b000-000000000016', 'Trio et légendes (miroir)', 'interieur', '[
    {"indice": 0, "nature": "photo", "x": 220, "y": 30, "largeur": 186, "hauteur": 124},
    {"indice": 1, "nature": "photo", "x": 111, "y": 30, "largeur": 89, "hauteur": 124},
    {"indice": 2, "nature": "photo", "x": 12, "y": 30, "largeur": 89, "hauteur": 124},
    {"indice": 3, "nature": "texte", "style": "legende", "x": 225, "y": 162, "largeur": 180, "hauteur": 14},
    {"indice": 4, "nature": "texte", "style": "legende", "x": 116, "y": 162, "largeur": 79, "hauteur": 14},
    {"indice": 5, "nature": "texte", "style": "legende", "x": 20, "y": 162, "largeur": 81, "hauteur": 14}
  ]');

-- ---------------------------------------------------------------------------
-- Couvertures et 4e : photo de la page droite et titre ; page gauche pour le résumé
-- ---------------------------------------------------------------------------

insert into public.gabarit (id, nom, role, definition)
select id::uuid, nom, role::public.role_double_page, definition::jsonb
from (values
  ('00000000-0000-4000-c000-000000000001', 'Couverture', 'couverture'),
  ('00000000-0000-4000-c000-000000000002', 'Couverture', 'couverture'),
  ('00000000-0000-4000-c000-000000000003', 'Couverture', 'couverture')
) as couverture (id, nom, role)
cross join (values ('[
  {"indice": 0, "nature": "photo", "x": 210, "y": 0, "largeur": 210, "hauteur": 150},
  {"indice": 1, "nature": "texte", "style": "titre_page", "x": 225, "y": 160, "largeur": 180, "hauteur": 24},
  {"indice": 2, "nature": "texte", "style": "legende", "x": 225, "y": 186, "largeur": 180, "hauteur": 12}
]')) as geometrie (definition);

insert into public.gabarit (id, nom, role, definition)
select id::uuid, nom, role::public.role_double_page, definition::jsonb
from (values
  ('00000000-0000-4000-c000-000000000011', 'Quatrième', 'quatrieme'),
  ('00000000-0000-4000-c000-000000000012', 'Quatrième', 'quatrieme'),
  ('00000000-0000-4000-c000-000000000013', 'Quatrième', 'quatrieme')
) as quatrieme (id, nom, role)
cross join (values ('[
  {"indice": 0, "nature": "photo", "x": 60, "y": 30, "largeur": 90, "hauteur": 90},
  {"indice": 1, "nature": "texte", "style": "legende", "x": 15, "y": 135, "largeur": 180, "hauteur": 50}
]')) as geometrie (definition);

-- ---------------------------------------------------------------------------
-- Modèles de livre : dix intérieures, soit 20 pages. Livre vierge : une seule intérieure,
-- pour partir de rien ; le Créateur ajoute ses doubles pages, ou importe et compose.
-- ---------------------------------------------------------------------------

insert into public.modele_livre (id, nom, theme_id, nombre_doubles_pages_depart)
values
  ('00000000-0000-4000-d000-000000000001', 'Généreux', '00000000-0000-4000-a000-000000000001', 10),
  ('00000000-0000-4000-d000-000000000002', 'Rythmé', '00000000-0000-4000-a000-000000000002', 10),
  ('00000000-0000-4000-d000-000000000003', 'Raconté', '00000000-0000-4000-a000-000000000003', 10),
  ('00000000-0000-4000-d000-000000000004', 'Livre vierge', '00000000-0000-4000-a000-000000000001', 1);

-- ---------------------------------------------------------------------------
-- Gabarits de chaque modèle : sa couverture, sa 4e et les intérieurs que le moteur peut choisir.
-- Le Livre vierge reprend ceux de Généreux. Suffixes des identifiants du catalogue ci-dessus.
-- ---------------------------------------------------------------------------

insert into public.modele_gabarit (modele_livre_id, gabarit_id)
select modele.id::uuid, ('00000000-0000-4000-' || suffixe)::uuid
from (values
  ('00000000-0000-4000-d000-000000000001', array[
    'c000-000000000001', 'c000-000000000011',
    'b000-000000000001', 'b000-000000000002', 'b000-000000000003', 'b000-000000000012']),
  ('00000000-0000-4000-d000-000000000002', array[
    'c000-000000000002', 'c000-000000000012',
    'b000-000000000004', 'b000-000000000005', 'b000-000000000006', 'b000-000000000007',
    'b000-000000000013']),
  ('00000000-0000-4000-d000-000000000003', array[
    'c000-000000000003', 'c000-000000000013',
    'b000-000000000008', 'b000-000000000009', 'b000-000000000010', 'b000-000000000011',
    'b000-000000000014', 'b000-000000000015', 'b000-000000000016']),
  ('00000000-0000-4000-d000-000000000004', array[
    'c000-000000000001', 'c000-000000000011',
    'b000-000000000001', 'b000-000000000002', 'b000-000000000003', 'b000-000000000012'])
) as modele (id, suffixes)
cross join unnest(modele.suffixes) as suffixe;
