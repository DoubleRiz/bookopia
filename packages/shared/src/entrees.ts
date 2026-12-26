import { z } from "zod";

// Entrées validées par le front avant d'appeler Supabase, pour le confort du Créateur.
// La vérification qui fait foi est celle de la fonction SQL. utilisateurId n'y figure jamais :
// la base le lit dans le jeton (auth.uid()).
// z.guid() et non z.uuid() : PostgreSQL accepte tout UUID bien formé, quelle que soit sa variante,
// et les identifiants du catalogue de départ (…-4000-d000-…) n'ont pas la variante RFC qu'exige z.uuid().

// Les messages de ce fichier s'affichent sous le champ refusé : ils disent quoi corriger, et
// donnent un exemple quand un format est attendu (RGAA 11.11).

const titreSchema = z.string().trim().min(1, "Indiquez un titre");

export const creerProjetSchema = z.object({
  titre: titreSchema,
  modeleLivreId: z.guid(),
  // Choisis par le moteur de gabarits du front ; creer_projet vérifie et copie, elle ne choisit pas.
  gabaritsInterieursIds: z.array(z.guid()),
});

// Même règle que la contrainte check de projet.titre : non vide, sans longueur maximale.
export const renommerProjetSchema = z.object({
  titre: titreSchema,
});

export const insererDoublePageSchema = z.object({
  gabaritId: z.guid(),
  position: z.int().min(1),
});

export const deplacerDoublePageSchema = z.object({
  position: z.int().min(1),
});

export const cadrageSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  zoom: z.number().min(1),
});

export const poserPhotoSchema = z.object({
  photoId: z.guid(),
  cadrage: cadrageSchema,
});

export type EntreeCreerProjet = z.infer<typeof creerProjetSchema>;
export type EntreeRenommerProjet = z.infer<typeof renommerProjetSchema>;
export type EntreeInsererDoublePage = z.infer<typeof insererDoublePageSchema>;
export type EntreeDeplacerDoublePage = z.infer<typeof deplacerDoublePageSchema>;
export type Cadrage = z.infer<typeof cadrageSchema>;
export type EntreePoserPhoto = z.infer<typeof poserPhotoSchema>;

// Normalisé ici plutôt qu'en base : l'unicité de l'email ne doit pas dépendre de la casse.
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Adresse e-mail invalide. Exemple : nom@domaine.fr"));

// Même règle que la contrainte check de utilisateur.nom_affichage : de 1 à 80 caractères utiles.
const nomAffichageSchema = z
  .string()
  .trim()
  .min(1, "Indiquez votre nom")
  .max(80, "80 caractères au plus");

// La règle du projet hébergé (password_requirements, BK-119), affichée avant l'envoi et au refus.
export const REGLE_MOT_DE_PASSE =
  "8 caractères minimum, dont une minuscule, une majuscule et un chiffre";

// Le minimum est aussi celui de Supabase Auth (minimum_password_length dans supabase/config.toml).
const nouveauMotDePasse = z
  .string()
  .min(8, REGLE_MOT_DE_PASSE)
  .max(128, "128 caractères au plus");

export const inscriptionSchema = z.object({
  email: emailSchema,
  motDePasse: nouveauMotDePasse,
  nomAffichage: nomAffichageSchema,
});

// Page « Mon compte » : le Créateur change son nom d'affichage, seule colonne qu'il peut modifier.
export const modifierNomAffichageSchema = z.object({
  nomAffichage: nomAffichageSchema,
});

// Aucune règle de longueur à la connexion : la refuser trahirait la règle d'inscription
// sans rien protéger, Supabase Auth tranche de toute façon.
export const connexionSchema = z.object({
  email: emailSchema,
  motDePasse: z
    .string()
    .min(1, "Indiquez votre mot de passe")
    .max(128, "128 caractères au plus"),
});

// Renvoi de l'e-mail de confirmation : l'adresse seule, normalisée comme à l'inscription.
export const renvoiConfirmationSchema = z.object({ email: emailSchema });

// E3, première étape : l'adresse qui recevra le lien de réinitialisation.
export const demandeReinitialisationSchema = z.object({ email: emailSchema });

// E3, seconde étape : même règle qu'à l'inscription.
export const nouveauMotDePasseSchema = z.object({
  motDePasse: nouveauMotDePasse,
});

export type EntreeInscription = z.infer<typeof inscriptionSchema>;
export type EntreeModifierNomAffichage = z.infer<
  typeof modifierNomAffichageSchema
>;
export type EntreeConnexion = z.infer<typeof connexionSchema>;
export type EntreeRenvoiConfirmation = z.infer<typeof renvoiConfirmationSchema>;
export type EntreeDemandeReinitialisation = z.infer<
  typeof demandeReinitialisationSchema
>;
export type EntreeNouveauMotDePasse = z.infer<typeof nouveauMotDePasseSchema>;

// Plafond de photos par livre. La base fait foi : le trigger verifier_plafond_photos refuse
// la 101e ligne. L'import le vérifie avant de préparer, pour ne déposer aucun fichier inutile.
export const PHOTOS_PAR_LIVRE_MAX = 100;
