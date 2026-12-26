import { redirect } from "react-router";
import type { z } from "zod";
import { ErreurAuthentification } from "./api/authentification";
import { ErreurNonAuthentifie, ErreurReseau } from "./api/client";

const ADRESSE_PAR_DEFAUT = "/livres";

// État « session expirée » : retour à la connexion sans perdre l'adresse demandée.
// Le loader qui lève ici n'a pas à savoir qu'une session existe.
export async function sousSession<T>(
  request: Request,
  charger: () => Promise<T>,
): Promise<T> {
  try {
    return await charger();
  } catch (erreur) {
    if (erreur instanceof ErreurNonAuthentifie) {
      const { pathname, search } = new URL(request.url);
      throw redirect(
        `/connexion?retour=${encodeURIComponent(pathname + search)}`,
      );
    }
    throw erreur;
  }
}

// Seule une adresse interne est suivie : sinon un lien piégé vers /connexion?retour=https://…
// enverrait le Créateur, juste connecté, sur un site tiers. « //x » et « /\x » sont des adresses externes.
export function adresseDeRetour(request: Request): string {
  const retour = new URL(request.url).searchParams.get("retour");
  if (
    retour &&
    retour.startsWith("/") &&
    !retour.startsWith("//") &&
    !retour.startsWith("/\\")
  ) {
    return retour;
  }
  return ADRESSE_PAR_DEFAUT;
}

export type ResultatFormulaire = {
  message?: string;
  champs?: Record<string, string[] | undefined>;
  // Adresse dont la confirmation est attendue : l'écran propose alors de renvoyer l'e-mail.
  emailAConfirmer?: string;
};

// La règle du projet hébergé (password_requirements, BK-119), affichée avant l'envoi et au refus.
export const REGLE_MOT_DE_PASSE =
  "8 caractères minimum, dont une minuscule, une majuscule et un chiffre";

// Codes de Supabase Auth que le Créateur peut corriger. Un email inconnu et un mot de passe faux
// donnent le même code : le message ne révèle pas si le compte existe.
const ERREURS_AUTHENTIFICATION: Record<string, ResultatFormulaire> = {
  invalid_credentials: { message: "Adresse e-mail ou mot de passe incorrect" },
  user_already_exists: {
    champs: { email: ["Un compte existe déjà avec cette adresse e-mail"] },
  },
  email_exists: {
    champs: { email: ["Un compte existe déjà avec cette adresse e-mail"] },
  },
  email_address_invalid: {
    champs: { email: ["Adresse e-mail invalide. Exemple : nom@domaine.fr"] },
  },
  // Le message donne la règle du projet hébergé (password_requirements, BK-119), que le front ne
  // vérifie pas : le local en est dispensé pour les comptes des e2e. La protection contre les mots
  // de passe divulgués n'est pas activée (spec du 2026-11-20) : seules la longueur et la composition
  // peuvent motiver ce refus.
  weak_password: {
    champs: {
      motDePasse: [REGLE_MOT_DE_PASSE],
    },
  },
  // E3 : Supabase Auth refuse de remettre le mot de passe actuel.
  same_password: {
    champs: {
      motDePasse: ["Choisissez un mot de passe différent de l'ancien"],
    },
  },
  // Confirmation d'e-mail activée sur le projet hébergé : le compte existe, mais le lien reçu
  // n'a pas encore été ouvert.
  email_not_confirmed: {
    message:
      "Votre adresse e-mail n'est pas encore confirmée. Ouvrez le lien reçu par e-mail, ou demandez-en un nouveau.",
  },
  // Supabase Auth espace les e-mails envoyés à une même adresse (60 s sur le projet hébergé).
  over_email_send_rate_limit: {
    message:
      "Un e-mail vient déjà de partir. Patientez une minute avant d'en demander un autre.",
  },
  over_request_rate_limit: {
    message: "Trop de tentatives. Patientez un instant, puis réessayez.",
  },
};

// Ce qu'un formulaire sait afficher : une erreur par champ, ou un message global.
// Le reste (base en erreur, contrat rompu) remonte à l'élément d'erreur de la route.
export function erreurDeFormulaire(erreur: unknown): ResultatFormulaire {
  if (erreur instanceof ErreurReseau) {
    return {
      message:
        "Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.",
    };
  }
  if (erreur instanceof ErreurAuthentification) {
    return (
      ERREURS_AUTHENTIFICATION[erreur.code] ?? {
        message: "La demande a été refusée. Réessayez.",
      }
    );
  }
  throw erreur;
}

// Le front valide d'abord, pour le confort : erreurs affichées sous chaque champ.
export function erreursDeValidation(erreur: z.ZodError): ResultatFormulaire {
  const champs: Record<string, string[]> = {};
  for (const probleme of erreur.issues) {
    const champ = String(probleme.path[0] ?? "");
    (champs[champ] ??= []).push(probleme.message);
  }
  return { champs };
}

export function texteDuChamp(donnees: FormData, nom: string): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur : "";
}
