# Audit RGAA

Grille d'audit de Bookopia selon le RGAA 4.1.2 (106 critères). Elle fonde la [déclaration d'accessibilité](../apps/web/src/ecrans/DeclarationAccessibilite.tsx) publiée sur `/accessibilite`. À refaire après chaque correction ou chaque nouvel écran.

## Résumé

| | |
|---|---|
| Date | 20 novembre 2026, mise à jour le 27 novembre et le 25 décembre 2026 |
| Auditeur | Gautier Baleda, avec un agent IA (auto-audit, pas d'auditeur externe) |
| Référentiel | RGAA 4.1.2, niveau AA |
| Corrections | 20 novembre 2026 (BK-135, lot A) : 6.1, 10.6, 10.11 sur l'accueil, 7.3 et 10.7. 27 novembre 2026 (BK-135, lot B) : 3.3, 10.11 dans l'éditeur, 12.1 ; 7.3 et 10.7 rejoués dans l'éditeur ; dérogation pour le PDF (13.3, 13.4) ; plan du site ajouté à l'échantillon. 25 décembre 2026 : six écrans ajoutés à l'échantillon, code source validé (8.2), 7.5 et 11.11 corrigés sur les formulaires |
| État | **Partiellement conforme** |
| Taux global | **98,3 %** : 58 critères conformes sur 59 applicables, 1 non conforme (1.3). 89,5 % après le lot A, 83,1 % avant toute correction |
| Critères dérogés | 2 (13.3 et 13.4, le PDF exporté), exclus du taux. Comptés non conformes, le taux serait de 95,1 % (58 sur 61) |
| Critère à vérifier | 1 (7.1), exclu du taux. Selon son résultat, le taux final est compris entre 96,7 % et 98,3 % |
| Taux moyen par page | 99,9 % (96,7 % après le lot A, 94,9 % avant toute correction) |

Le taux global compte un critère comme non conforme dès qu'il l'est sur une seule page. Le taux moyen fait la moyenne des taux de chaque page. Les contenus sous dérogation sortent du calcul, comme les critères non applicables.

## Échantillon

| Code | Page | Adresse | Taux |
|---|---|---|---|
| A | E0 Accueil | `/` | 100 % |
| C | E1 Connexion | `/connexion` | 100 % |
| L | E4 Mes livres, avec les surcouches Nouveau livre, Renommer et Supprimer | `/livres`, `/livres/nouveau` | 100 % |
| I | E5 Import de photos (surcouche de l'éditeur) | `/livre/:id/import` | 100 % |
| E | E7 Éditeur | `/livre/:id` | 97,9 % |
| X | E9 Export | `/livre/:id/export` | 100 % |
| M | Mentions légales | `/mentions-legales` | 100 % |
| D | Déclaration d'accessibilité | `/accessibilite` | 100 % |
| P | Plan du site | `/plan-du-site` | 100 % |
| N | E2 Inscription, avec « Vérifiez votre boîte mail » | `/inscription` | 100 % |
| F | Confirmation de l'adresse, lien refusé et renvoi | `/confirmation` | 100 % |
| O | E3 Mot de passe oublié, demande et nouveau mot de passe | `/mot-de-passe` | 100 % |
| T | E10 Mon compte, avec la surcouche de suppression | `/compte` | 100 % |
| G | Nos engagements | `/nos-engagements` | 100 % |
| K | Politique de confidentialité | `/politique-de-confidentialite` | 100 % |

Les six premiers écrans sont ceux de l'étape BK-131. Les pages légales et le plan du site sont ajoutés parce que le RGAA les demande dans tout échantillon. Le plan du site, créé le 27 novembre 2026, reprend la mise en page des mentions légales : ses critères ont été évalués comme les siens, puis vérifiés sur la page (titre, langue, titres, noms des liens, ordre de tabulation et anneau de focus, contraste des liens, 320 px).

Les six derniers écrans ont été audités le 25 décembre 2026, dans leurs différents états : au repos, en erreur, après l'envoi, et surcouche ouverte.

## Méthode

Environnement : Chromium (Playwright) sur macOS, serveur de développement local, Supabase local, compte de test créé par l'inscription, livre « Raconté » avec une photo.

| Vérification | Comment |
|---|---|
| Structure et noms | Relevé scripté du DOM et de l'arbre d'accessibilité : titres, repères, noms des liens, boutons et champs, attributs ARIA, identifiants dupliqués |
| Contrastes | Calcul du ratio de chaque texte visible sur son fond. Composants (bordures de champ, cadres) calculés à partir des couleurs relevées |
| Clavier | Parcours au Tab de chaque page, anneau de focus relevé à chaque arrêt. Surcouches : focus à l'ouverture, Échap, retour du focus. Éditeur : sélection d'un cadre, pose d'une photo, déplacement et édition d'un cadre texte |
| Lien d'évitement | Tab puis Entrée sur chaque page, y compris l'éditeur et l'export en plein cadre : le focus va bien au `<main>` |
| Zoom et reflow | Captures à 1280, 640 (zoom 200 %) et 320 px de large, mesure du défilement horizontal |
| Espacement du texte | Feuille de style imposant les valeurs du critère 10.12, puis recherche de texte coupé |
| Formulaires | Envoi vide, identifiants faux |
| Code source | 25 décembre 2026 : Nu Html Checker du W3C, lancé en local, sur le HTML rendu de la version de production. 42 états couvrant les quinze pages, leurs surcouches et l'adresse inconnue |

Ce qui n'a pas été fait :

- **Audit complet au lecteur d'écran.** L'application a été essayée avec VoiceOver par Gautier après l'audit, sans problème rencontré. Cet essai ne suit pas la grille critère par critère : 7.1 reste hors du taux.
- **Audit sur mobile réel.** Le reflow est vérifié dans un navigateur de bureau à 320 px. L'application a aussi été essayée par Gautier sur un vrai téléphone, sans problème rencontré, mais sans suivre la grille.

## Non-conformités

| Critère | Page | Défaut constaté |
|---|---|---|
| 1.3 | E | Les photos de la réserve sont nommées par leur nom de fichier (« phare.png »). Le design system prévoit un texte alternatif par défaut, modifiable : il n'est pas implémenté. Étape à part : colonne `texte_alternatif` modifiable, la date de prise de vue par défaut (aucun lieu n'est stocké) |

## Dérogations

| Critère | Page | Contenu | Justification |
|---|---|---|---|
| 13.3, 13.4 | X | Le PDF exporté | Charge disproportionnée. C'est un fichier d'impression, destiné à l'imprimeur, fait des photos personnelles du Créateur. Le rendre accessible demanderait de baliser le PDF (pdf-lib ne le permet pas) et de faire décrire chaque photo au Créateur. Une version accessible à côté se heurte au même obstacle : sans description des photos, elle ne donne pas la même information. Alternative partielle : les textes et l'ordre des doubles pages se consultent dans l'éditeur ; les photos n'y seront décrites qu'une fois 1.3 corrigé |

## Corrections de BK-135

| Critère | Page | Correction | Vérifié |
|---|---|---|---|
| 6.1 | A | Nom du lien « Essayer ce modèle : Généreux », qui commence par l'intitulé visible | Test de composant |
| 6.1 | X | Seule la flèche de « Corriger → » est masquée : le mot est lu | Test de composant |
| 10.6 | C | « Créer un compte » est souligné | Capture à 320 px |
| 10.11 | A | En-tête resserré à moins de 720 px : plus de défilement horizontal (345 px mesurés avant, 320 après) | Mesure à 320 px |
| 7.3 | E | Après Échap, le focus retourne au cadre texte (`data-emplacement`) | e2e `accessibilite-editeur.spec.ts` (27 nov.) |
| 10.7 | E | Règle ajoutée pour que l'anneau de focus s'affiche sur la miniature courante | e2e `accessibilite-editeur.spec.ts` (27 nov.) |
| 3.3 | C, L, E | Jeton « bordure de champ » `#8A76BB` sur les champs, les cadres photo vides et les cadres texte : 3,90:1 sur blanc, 3,61:1 sur la page `#FFF5E6`, 3,45:1 sur le fond `#F4EFFC` du cadre vide | Ratios calculés, captures |
| 10.11 | E | Sous 600 px, le bouton « Changer le gabarit » rejoint le flux au-dessus de la double page ; au-delà, l'aide s'écarte du bouton. Le chevauchement existait aussi vers 600 et 1100 px | e2e `accessibilite-editeur.spec.ts`, de 320 à 1280 px |
| 12.1 | A, L, M, D | Page Plan du site, liée depuis le pied de page. Le pied de page apparaît aussi sur Mes livres | e2e `accessibilite-editeur.spec.ts`, test de composant |

Le lot A (20 nov.) a été fait sans Supabase local. Le lot B (27 nov.) a rejoué l'éditeur avec Supabase local et un compte créé par l'inscription. Chaque test e2e de l'éditeur a été vu en échec sans sa correction.

## Corrections du 25 décembre 2026

| Critère | Page | Correction | Vérifié |
|---|---|---|---|
| 8.2 | L, E | Le dessin d'une double page (`<figure>`, `<div>`) était posé dans un bouton ou une étiquette : il n'utilise plus que des `<span>` hors de l'éditeur | Nu Html Checker, test de composant |
| 7.5 | N, F, O, T, et C, L par le même composant | L'erreur d'un champ porte `role="alert"` : elle est annoncée sans attendre le retour sur le champ | Relevé du DOM après un envoi refusé |
| 11.11 | N, F, O, T, et C, L par les mêmes schémas | « Trop petit : chaîne de caractères doit avoir >=1 caractères » devient « Indiquez votre nom ». L'adresse refusée donne un exemple | Test unitaire |

Le validateur signale encore deux avertissements, qui ne sont pas des erreurs : les colonnes de l'import sont des `<section>` sans titre, et l'écran « adresse inconnue » n'a pas de `<h1>`. Il ne connaît pas non plus l'unité CSS `cqw`, valide et hors du critère 8.2.

## À vérifier

| Critère | Pages | Ce qu'il reste à faire |
|---|---|---|
| 7.1 | I, E, X | Composants personnalisés de l'éditeur : boutons sur `div` et sur `rect` SVG, groupe, figure, statut « Enregistré », zone de texte riche. Leur nom, leur rôle et leur état sont corrects dans l'arbre d'accessibilité : reste à les contrôler un par un avec VoiceOver |

Restent aussi à contrôler un par un avec VoiceOver, sans critère RGAA propre :

- BK-130 : l'annonce du titre de l'écran à chaque navigation.
- BK-129 : le lien d'évitement, annoncé puis suivi.
- L'éditeur et l'export ont le même `<h1>`, le titre du livre. Le titre de l'onglet les distingue (8.6 conforme), mais un lecteur d'écran qui annonce le `<h1>` ne fait pas la différence entre les deux écrans.

## Remarques hors grille

Défauts constatés pendant l'audit qui ne rendent pas un critère non conforme, à corriger quand même :

- **Connexion** : après un refus (« Email ou mot de passe incorrect »), le message est annoncé (`role="alert"`) mais le focus retombe sur le `<body>`. Les champs ne portent pas `aria-invalid`.
- **Import** : ouvert par son adresse puis fermé par Échap, le focus retombe sur le `<body>` (ouvert par le bouton, il revient bien au bouton).
- **Adresse inconnue et livre introuvable** : le titre de l'écran est un `<h2>`, sans `<h1>`.
- **Mon compte et politique de confidentialité** : à 320 px, avec les espacements du critère 10.12, la page défile un peu horizontalement (53 et 40 px). Aucun texte n'est coupé.
- **Export** : après un rendu, deux encarts « PDF » s'affichent l'un sous l'autre (« PDF à jour. », puis le fichier).
- **Accueil** : l'étiquette « Prêt à imprimer » (blanc sur corail, 3,06:1 en 12 px) fait partie d'une illustration masquée (`aria-hidden`). Texte décoratif, donc exempté du 3.2, mais le design system réserve le corail au grand texte.
- **Mention de l'état de conformité** : elle figure dans le pied de page des pages publiques et, depuis le lot B, de Mes livres. Les écrans plein cadre (éditeur, import, export) n'ont pas de pied de page et ne l'affichent pas.
- **Validation native** : sur la connexion, un champ obligatoire vide déclenche la bulle du navigateur, dans la langue du navigateur.

## Grille

A accueil · C connexion · L Mes livres · I import · E éditeur · X export · M mentions légales · D déclaration · P plan du site · N inscription · F confirmation de l'adresse · O mot de passe oublié · T Mon compte · G Nos engagements · K politique de confidentialité. C conforme · NC non conforme · NA non applicable · AV à vérifier · DC dérogation pour charge disproportionnée.

### 1. Images

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1.1 | Image porteuse d'information : alternative | NA | NA | C | C | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |
| 1.2 | Image de décoration ignorée | C | NA | C | C | C | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |
| 1.3 | Alternative pertinente | NA | NA | C | C | **NC** | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | **NC** |
| 1.4 | Captcha ou image-test : alternative identifiant sa nature | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 1.5 | Captcha : autre solution d'accès | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 1.6 | Description détaillée si nécessaire | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 1.7 | Description détaillée pertinente | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 1.8 | Image texte remplacée par du texte stylé | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 1.9 | Légende d'image correctement reliée | NA | NA | NA | NA | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |

### 2. Cadres

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2.1 | Cadre : titre | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 2.2 | Titre de cadre pertinent | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |

### 3. Couleurs

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 3.1 | Information pas donnée par la couleur seule | C | C | C | C | C | C | NA | NA | NA | C | C | C | C | NA | NA | C |
| 3.2 | Contraste du texte | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 3.3 | Contraste des composants d'interface | C | C | C | C | C | C | NA | NA | NA | C | C | C | C | NA | NA | C |

### 4. Multimédia

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 4.1 | Média temporel : transcription ou audiodescription | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.2 | Transcription ou audiodescription pertinente | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.3 | Média synchronisé : sous-titres | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.4 | Sous-titres pertinents | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.5 | Média temporel : son ou contenu alternatif | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.6 | Audiodescription synchronisée pertinente | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.7 | Média clairement identifiable | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.8 | Média non temporel : alternative | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.9 | Alternative au média non temporel pertinente | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.10 | Son déclenché automatiquement contrôlable | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.11 | Média temporel contrôlable au clavier et à la souris | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.12 | Média non temporel compatible avec les technologies d'assistance | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 4.13 | Média temporel et non temporel : fonctionnalités accessibles | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |

### 5. Tableaux

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 5.1 | Tableau complexe : résumé | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 5.2 | Résumé de tableau complexe pertinent | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 5.3 | Tableau de mise en forme linéarisé | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 5.4 | Tableau de données : titre associé | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 5.5 | Titre de tableau pertinent | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 5.6 | En-têtes de ligne et de colonne déclarés | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 5.7 | Cellules associées aux en-têtes | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 5.8 | Tableau de mise en forme sans éléments de tableau de données | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |

### 6. Liens

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 6.1 | Lien explicite | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 6.2 | Lien avec un intitulé | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |

### 7. Scripts

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 7.1 | Script compatible avec les technologies d'assistance | C | C | C | **AV** | **AV** | **AV** | C | C | C | C | C | C | C | C | C | **AV** |
| 7.2 | Alternative au script pertinente | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 7.3 | Script contrôlable au clavier et à la souris | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 7.4 | Changement de contexte signalé ou à l'initiative de l'utilisateur | NA | C | C | C | C | C | NA | NA | NA | C | C | C | C | NA | NA | C |
| 7.5 | Messages de statut restitués | NA | C | C  | C | C | C | NA | NA | NA | C | C | C | C | NA | NA | C |

### 8. Éléments obligatoires

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 8.1 | Type de document défini | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 8.2 | Code source valide | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 8.3 | Langue par défaut présente | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 8.4 | Code de langue pertinent | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 8.5 | Titre de page présent | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 8.6 | Titre de page pertinent | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 8.7 | Changements de langue indiqués | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 8.8 | Code de langue des changements valide et pertinent | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 8.9 | Balises non utilisées à des fins de présentation | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 8.10 | Changements du sens de lecture signalés | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |

### 9. Structuration de l'information

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 9.1 | Information structurée par des titres | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 9.2 | Structure du document cohérente | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 9.3 | Listes correctement structurées | C | NA | C | C | C | C | C | C | C | NA | NA | NA | C | C | C | C |
| 9.4 | Citations correctement indiquées | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |

### 10. Présentation de l'information

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 10.1 | Feuilles de styles pour la présentation | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.2 | Contenu visible présent sans feuilles de styles | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.3 | Information compréhensible sans feuilles de styles | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.4 | Texte lisible à 200 % | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.5 | Couleurs de police et de fond déclarées ensemble | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.6 | Lien dans un texte visible par rapport au texte | NA | C | NA | NA | NA | NA | C | C | C | C | C | C | NA | NA | C | C |
| 10.7 | Prise de focus visible | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.8 | Contenus cachés ignorés par les technologies d'assistance | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.9 | Information pas donnée par la forme, la taille ou la position seules | C | C | C | C | C | C | NA | NA | NA | C | C | C | C | NA | NA | C |
| 10.10 | Idem, implémentation | C | C | C | C | C | C | NA | NA | NA | C | C | C | C | NA | NA | C |
| 10.11 | Pas de défilement dans deux dimensions à 320 px | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.12 | Espacement du texte redéfinissable | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 10.13 | Contenus additionnels au survol ou au focus contrôlables | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 10.14 | Contenus additionnels en CSS atteignables au clavier | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |

### 11. Formulaires

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 11.1 | Champ avec une étiquette | NA | C | C | C | C | NA | NA | NA | NA | C | C | C | C | NA | NA | C |
| 11.2 | Étiquette pertinente | NA | C | C | C | C | NA | NA | NA | NA | C | C | C | C | NA | NA | C |
| 11.3 | Étiquettes cohérentes entre champs de même fonction | NA | NA | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |
| 11.4 | Étiquette accolée au champ | NA | C | C | C | NA | NA | NA | NA | NA | C | C | C | C | NA | NA | C |
| 11.5 | Champs de même nature regroupés | NA | NA | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |
| 11.6 | Regroupement avec une légende | NA | NA | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |
| 11.7 | Légende pertinente | NA | NA | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |
| 11.8 | Items de liste de choix regroupés | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 11.9 | Intitulé de bouton pertinent | NA | C | C | C | C | C | NA | NA | NA | C | C | C | C | NA | NA | C |
| 11.10 | Contrôle de saisie pertinent | NA | C | C | NA | NA | NA | NA | NA | NA | C | C | C | C | NA | NA | C |
| 11.11 | Suggestions de correction | NA | C | C  | NA | NA | NA | NA | NA | NA | C | C | C | C | NA | NA | C |
| 11.12 | Données financières, juridiques ou personnelles : modifiables ou confirmées | NA | NA | C | NA | C | NA | NA | NA | NA | NA | NA | C | C | NA | NA | C |
| 11.13 | Finalité d'un champ déduite (autocomplete) | NA | C | NA | NA | NA | NA | NA | NA | NA | C | C | C | C | NA | NA | C |

### 12. Navigation

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 12.1 | Au moins deux systèmes de navigation | C | NA | C | NA | NA | NA | C | C | C | NA | NA | NA | C | C | C | C |
| 12.2 | Menu et navigation à la même place | C | NA | C | NA | NA | NA | C | C | C | NA | NA | NA | C | C | C | C |
| 12.3 | Plan du site pertinent | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 12.4 | Plan du site atteignable de manière identique | C | NA | C | NA | NA | NA | C | C | C | NA | NA | NA | C | C | C | C |
| 12.5 | Moteur de recherche atteignable de manière identique | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 12.6 | Zones de regroupement atteignables ou évitables | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 12.7 | Lien d'évitement ou d'accès rapide au contenu | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 12.8 | Ordre de tabulation cohérent | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 12.9 | Pas de piège au clavier | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 12.10 | Raccourcis clavier d'une seule touche contrôlables | NA | NA | NA | NA | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |
| 12.11 | Contenus additionnels atteignables au clavier | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |

### 13. Consultation

| Critère | Intitulé | A | C | L | I | E | X | M | D | P | N | F | O | T | G | K | Site |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 13.1 | Limite de temps contrôlable | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 13.2 | Pas de nouvelle fenêtre sans action de l'utilisateur | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 13.3 | Document en téléchargement : version accessible | NA | NA | NA | NA | NA | DC | NA | NA | NA | NA | NA | NA | NA | NA | NA | DC |
| 13.4 | Document en téléchargement accessible : même information | NA | NA | NA | NA | NA | DC | NA | NA | NA | NA | NA | NA | NA | NA | NA | DC |
| 13.5 | Contenu cryptique : alternative | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 13.6 | Alternative au contenu cryptique pertinente | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 13.7 | Changements brusques de luminosité ou flash | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 13.8 | Contenu en mouvement ou clignotant contrôlable | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
| 13.9 | Contenu consultable quelle que soit l'orientation | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C | C |
| 13.10 | Gestes complexes : alternative | NA | NA | NA | NA | C | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | C |
| 13.11 | Actions au pointeur annulables | C | C | C | C | C | C | NA | NA | NA | C | C | C | C | NA | NA | C |
| 13.12 | Fonctionnalités par mouvement de l'appareil : alternative | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA | NA |
