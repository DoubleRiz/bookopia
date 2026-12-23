-- Colonnes retirées : le schéma ne garde que ce que l'application lit ou écrit.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

select hasnt_column('public', 'theme', 'rayon_angles', 'Le thème n''a plus de rayon d''angles');
select hasnt_column('public', 'theme', 'marge_interieure', 'Le thème n''a plus de marge intérieure');
select hasnt_column('public', 'modele_livre', 'cle_apercu', 'Le modèle de livre n''a plus de clé d''aperçu');
select hasnt_column('public', 'photo', 'source_type', 'La photo n''a plus de source');
select hasnt_type('public', 'source_photo', 'Le type source_photo n''existe plus');
select hasnt_column('public', 'gabarit', 'famille', 'Le gabarit n''a plus de famille : modele_gabarit le lie à ses modèles');
select hasnt_column('public', 'modele_livre', 'famille', 'Le modèle de livre n''a plus de famille');
select hasnt_column('public', 'modele_livre', 'gabarit_couverture_id', 'La couverture du modèle passe par modele_gabarit');
select hasnt_column('public', 'modele_livre', 'gabarit_quatrieme_id', 'La 4e du modèle passe par modele_gabarit');

select * from finish();
rollback;
