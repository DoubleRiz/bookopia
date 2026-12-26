# Export pour l'imprimeur et numéros de page

Lot L7 · Export prêt impression. Aucune étape Notion n'existe encore pour ce travail. Écrans : E9 Export, E7 Éditeur, E8 Couverture (numéros et contrôle). Règles : RG-16, RG-20, RG-21, RG-22.

## Objectif

Le Créateur télécharge deux PDF qu'un imprimeur en ligne accepte : l'intérieur en pages simples et la couverture à plat. Les pages intérieures sont numérotées, à l'écran comme dans le PDF.

Aujourd'hui, chaque page du PDF est une double page de 420 × 210 mm avec traits de coupe. Or KDP et Pixartprinting demandent des pages simples, et Lulu refuse les traits de coupe.

## Décisions

| Sujet | Décision | Coût assumé |
|---|---|---|
| Unité d'édition | Inchangée : la double page. Seul le rendu découpe au pli | Le rendu dessine deux fois une photo qui traverse le pli (l'image n'est intégrée qu'une fois) |
| Forme de l'export | Deux PDF : intérieur et couverture. Le PDF en doubles pages disparaît | Un imprimeur *layflat* qui voudrait des doubles pages n'est plus servi. Écarté : garder les trois, un choix de plus pour le Créateur |
| Pages blanches | Une au début, une à la fin de l'intérieur | Deux pages imprimées vides. Sans la première, les pages 2 et 3 ne seraient plus face à face |
| Nombre de pages | 2N + 2 pour N intérieures, aucun multiple imposé | RG-19 reste retirée : l'imprimeur complète lui-même si sa reliure exige un multiple |
| Traits de coupe | Retirés des deux PDF. MediaBox = BleedBox, TrimBox posée | Un imprimeur qui voudrait des traits les ajoute depuis la TrimBox |
| Largeur du dos | Saisie par le Créateur sur E9, en millimètres, d'après l'imprimeur | Une valeur à aller chercher. Écarté : la calculer, l'application ne connaît pas le papier |
| Contenu du dos | La couleur de fond du thème, sans texte | Pas de titre sur la tranche |
| Type de couverture | Souple, ou agrafée avec un dos de 0 | Une couverture rigide demande des rabats bien plus larges que 3 mm : hors périmètre |
| Stockage | Une seule clé, deux fichiers : `{cle}.pdf` et `{cle}-couverture.pdf` | Le lien entre les deux tient au nom. Écarté : une seconde colonne de clé, qui obligerait à modifier la purge des orphelins ; elle lit les 36 premiers caractères du nom et reconnaît déjà les deux |
| Numéro sur une photo | Aucun numéro quand un cadre photo couvre son emplacement | Un livre Généreux n'a presque aucun numéro. Écarté : numéro par-dessus la photo, à la lisibilité variable |

**Écart avec les spécifications fonctionnelles.** E8 y dit : « Pas de tranche, pas de choix souple ou rigide dans le MVP ». Gautier a accepté le 25 décembre 2026 le champ « largeur du dos ». La phrase est à corriger dans Notion, sur son accord.

## Géométrie

### Intérieur

| Boîte | Taille (mm) | Position |
|---|---|---|
| MediaBox et BleedBox | 216 × 216 | 0 |
| TrimBox | 210 × 210 | décalée de 3 mm |

- Ordre : page blanche, puis pour chaque intérieure sa page gauche et sa page droite, puis page blanche. L'intérieure n donne les pages 2n et 2n + 1 du PDF : le numéro imprimé est le rang dans le fichier.
- La page gauche montre X de −3 à 213, la page droite X de 207 à 423. Côté pli, les 3 mm de débord montrent la page voisine : une photo qui traverse le pli y continue.
- Un emplacement qui n'entre pas dans la fenêtre d'une page n'y est pas dessiné.
- Les pages blanches portent la couleur de fond du thème.

### Couverture

Une seule page, de gauche à droite : fond perdu, 4e, dos, première, fond perdu.

| Boîte | Taille (mm) |
|---|---|
| MediaBox et BleedBox | 426 + dos × 216 |
| TrimBox | 420 + dos × 210, décalée de 3 mm |

- La 4e est la moitié gauche (X 0 à 210) de la double page `quatrieme`. La première est la moitié droite (X 210 à 420) de la double page `couverture`.
- Chaque moitié est découpée au bord du dos : rien n'y déborde.
- Les deux autres moitiés ne sont pas imprimées. Les gabarits les laissent vides, mais un cadre texte peut y être déplacé : voir les contrôles.

## Numéros de page

Fonction pure `numerosDePage(position, emplacements)` dans `packages/shared`, appelée par le PDF et par l'écran. Elle rend zéro, un ou deux numéros avec leur position.

- Intérieures seulement : 2n à gauche, 2n + 1 à droite. Ni couverture, ni 4e, ni pages blanches.
- Place : ligne de base à Y = 203, alignée sur la marge extérieure, X = 12 à gauche et X = 408 à droite (texte calé à droite).
- Police de légende du thème, 8 pt, couleur de texte de la palette.
- Un cadre photo, même vide, qui recouvre la place du numéro le supprime. La numérotation continue de compter la page.
- Un cadre texte ne peut pas le recouvrir : `placer_cadre_texte` impose déjà 12 mm de marge en bas.

**Coût assumé** : le numéro est à 7 mm de la coupe, en deçà des 15 mm de sécurité du texte et des 10 mm que conseille Pixartprinting. Il ne peut pas remonter : les photos descendent jusqu'à Y = 198.

La police de légende est chargée dès qu'un numéro est dessiné, même si le livre n'a aucun texte.

## Base

Migration : `export.largeur_dos_mm numeric(3,1)`, entre 0 et 50, nullable, et les droits d'insertion et de modification sur cette colonne. Les règles RLS d'`export` ne changent pas.

`null` désigne un export fait avant ce changement : un seul PDF, en doubles pages. E9 propose alors toujours ce fichier au téléchargement, avec la mention « Ancien format, relancez le rendu ».

## Écran E9

- Champ « Largeur du dos (mm) », avec l'aide : « L'épaisseur du livre fermé. Votre imprimeur la donne selon le papier et le nombre de pages. 0 pour un livre agrafé. » Prérempli avec la valeur du dernier export, sinon 0.
- Une valeur illisible, négative ou supérieure à 50 affiche une erreur sous le champ et retient l'export. C'est une saisie invalide, pas un contrôle de contenu : RG-16 n'est pas en cause.
- Deux téléchargements : « {titre} - intérieur.pdf » et « {titre} - couverture.pdf », avec leur taille. La carte rappelle la largeur du dos utilisée.
- Si le champ diffère de la valeur du dernier export, la carte dit que la couverture est à refaire.
- Nouveau contrôle, sans blocage : les cadres texte écrits placés sur une moitié non imprimée de la couverture ou de la 4e, même en partie.

## Déroulé de l'export

`rendre(livre, { largeur_dos_mm })` rend `{ interieur, couverture }`. `exporter` dépose les deux fichiers, puis écrit la ligne, puis supprime les anciens. Si un dépôt ou l'écriture échoue, les fichiers neufs sont retirés et les anciens PDF restent (RG-21, RG-22). La limite de 50 Mo vaut pour chaque fichier.

## Découpage

1. **Base** : migration, pgTAP (bornes, droits, deux Créateurs, purge qui garde les deux fichiers), types générés.
2. **`packages/shared`** : `numerosDePage`, rendu de l'intérieur, rendu de la couverture, contrôle des cadres non imprimés.
3. **`apps/web`** : `exporter`, API, E9, numéros dans `DoublePage`.
4. **e2e** : `premier-pdf.spec.ts` vérifie les deux fichiers, le nombre de pages et les TrimBox.

Contrôle visuel des deux PDF par `pdftoppm` : photo qui traverse le pli, numéros, dos de 0 et de 8 mm.

## Hors périmètre

- Couverture rigide, titre sur le dos, choix du papier ou de l'imprimeur.
- PDF/X et conversion CMJN : l'imprimeur convertit, comme aujourd'hui.
- Réglage des numéros (position, style, masquage).
- `docs/architecture.md`, `docs/modele-donnees.md` et `docs/design-system.md` : à mettre à jour sur accord de Gautier.
