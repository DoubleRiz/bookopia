-- Retire les colonnes que l'application ne lit ni n'écrit, pour que le modèle de données
-- ne décrive que ce qui sert.
--   theme.rayon_angles et theme.marge_interieure : valaient 0 partout, jamais lues.
--   modele_livre.cle_apercu : aucun visuel n'existe, l'aperçu d'un modèle est dessiné par le front.
--   photo.source_type : valait toujours 'upload', l'import Google Photos n'existe pas.
-- Le droit d'insertion sur photo.source_type disparaît avec la colonne.

alter table public.theme
  drop column rayon_angles,
  drop column marge_interieure;

alter table public.modele_livre
  drop column cle_apercu;

alter table public.photo
  drop column source_type;

drop type public.source_photo;
