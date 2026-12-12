-- Fond blanc : les doubles pages d'un livre sont toujours sur fond blanc, quel que soit le thème.
-- Un thème garde sa typographie, la couleur de son texte et son filet ; il ne colore plus le papier.
-- Le fond reste dans la palette, lu tel quel par l'éditeur et par le rendu PDF : la contrainte
-- garantit qu'il vaut blanc, sans toucher au front ni au schéma Zod.

update public.theme
set palette = jsonb_set(palette, '{fond}', '"#FFFFFF"')
where palette->>'fond' is distinct from '#FFFFFF';

alter table public.theme
  add constraint theme_fond_blanc check (palette->>'fond' = '#FFFFFF');

comment on constraint theme_fond_blanc on public.theme is
  'Les livres sont imprimés sur fond blanc : aucun thème ne colore le fond des doubles pages.';
