import {
  type AuthError,
  isAuthApiError,
  isAuthRetryableFetchError,
  isAuthSessionMissingError,
  isAuthWeakPasswordError,
} from "@supabase/supabase-js";
import type {
  EntreeConnexion,
  EntreeDemandeReinitialisation,
  EntreeInscription,
  EntreeNouveauMotDePasse,
  EntreeRenvoiConfirmation,
} from "@bookopia/shared";
import {
  lireErreurDuLien,
  recuperationEnCours,
  supabase,
  terminerRecuperation,
} from "../supabase";
import { ErreurNonAuthentifie, ErreurReseau, verifier } from "./client";

export type Utilisateur = {
  id: string;
  email: string;
  nom_affichage: string;
};

// Le Créateur a fait une erreur que le formulaire sait expliquer : identifiants faux, email déjà pris…
// code : code d'erreur de Supabase Auth.
export class ErreurAuthentification extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "ErreurAuthentification";
  }
}

function traduire(erreur: AuthError): Error {
  if (isAuthRetryableFetchError(erreur)) {
    return new ErreurReseau();
  }
  // supabase-js lève weak_password dans sa propre classe, que isAuthApiError ne reconnaît pas.
  if (isAuthWeakPasswordError(erreur)) {
    return new ErreurAuthentification("weak_password");
  }
  if (isAuthApiError(erreur) && erreur.status < 500) {
    return new ErreurAuthentification(erreur.code ?? "inconnu");
  }
  return erreur;
}

export async function connecter(entree: EntreeConnexion) {
  const { error } = await supabase.auth.signInWithPassword({
    email: entree.email,
    password: entree.motDePasse,
  });
  if (error) throw traduire(error);
}

// Adresse où le lien de l'e-mail de confirmation ramène le Créateur. Supabase Auth ne la suit que si
// elle figure dans ses « Redirect URLs » ; sinon il renvoie au Site URL, sur l'accueil.
function adresseDeConfirmation(): string {
  return new URL("/confirmation", window.location.origin).href;
}

// Le nom d'affichage voyage dans les métadonnées : le trigger d'inscription crée la ligne utilisateur.
// Sans session en retour, Supabase Auth attend que l'adresse soit confirmée par le lien envoyé.
export async function inscrire(
  entree: EntreeInscription,
): Promise<{ confirmationRequise: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: entree.email,
    password: entree.motDePasse,
    options: {
      data: { nom_affichage: entree.nomAffichage },
      emailRedirectTo: adresseDeConfirmation(),
    },
  });
  if (error) throw traduire(error);
  return { confirmationRequise: data.session === null };
}

export async function renvoyerConfirmation(entree: EntreeRenvoiConfirmation) {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: entree.email,
    options: { emailRedirectTo: adresseDeConfirmation() },
  });
  if (error) throw traduire(error);
}

// E3. Supabase Auth répond pareil que l'adresse ait un compte ou non, sauf quand il refuse un
// second e-mail trop rapproché : ce délai n'est compté que pour un compte existant. Le refus est
// donc tu, sinon la réponse trahirait le compte (spec du 2026-12-19). Le même code sert au quota
// d'e-mails de tout le projet : rien ne part alors, et le message de E3 invite à réessayer plus tard.
// L'adresse de retour est construite sur l'origine du front : Supabase Auth refuse les autres hôtes.
export async function demanderReinitialisation(
  entree: EntreeDemandeReinitialisation,
) {
  const { error } = await supabase.auth.resetPasswordForEmail(entree.email, {
    redirectTo: new URL("/mot-de-passe", window.location.origin).href,
  });
  if (error && error.code !== "over_email_send_rate_limit") {
    throw traduire(error);
  }
}

export type EtapeReinitialisation =
  { etape: "demande"; lienRefuse: boolean } | { etape: "nouveau" };

// Étape de E3 à afficher. La marque posée par le lien de l'e-mail ne suffit pas : sans session
// (jeton refusé, session fermée depuis), le Créateur refait une demande.
export async function etapeDeReinitialisation(): Promise<EtapeReinitialisation> {
  if (recuperationEnCours()) {
    const { data } = await supabase.auth.getSession();
    if (data.session) return { etape: "nouveau" };
    terminerRecuperation();
    return { etape: "demande", lienRefuse: true };
  }
  return { etape: "demande", lienRefuse: lireErreurDuLien() !== null };
}

// Refus qui rendent la session du lien inutilisable pour changer le mot de passe : session
// absente, supprimée par le serveur (changement fait ailleurs), jeton invalide, ou session trop
// ancienne pour secure_password_change.
function sessionDuLienRefusee(erreur: AuthError): boolean {
  return (
    isAuthSessionMissingError(erreur) ||
    erreur.code === "session_not_found" ||
    erreur.code === "bad_jwt" ||
    erreur.code === "reauthentication_needed"
  );
}

// E3, depuis la session ouverte par le lien de l'e-mail. Si le serveur la refuse, supabase-js la
// garde : elle est fermée ici, sans quoi le loader reproposerait le même formulaire. La marque reste,
// et le loader, sans session, affiche la demande avec « lien refusé ».
export async function changerMotDePasse(entree: EntreeNouveauMotDePasse) {
  const { error } = await supabase.auth.updateUser({
    password: entree.motDePasse,
  });
  if (error) {
    if (sessionDuLienRefusee(error)) {
      await supabase.auth.signOut({ scope: "local" });
      throw new ErreurNonAuthentifie();
    }
    throw traduire(error);
  }
  terminerRecuperation();
}

export async function deconnecter() {
  terminerRecuperation();
  await supabase.auth.signOut();
}

// getSession lit la session locale (renouvelée au besoin) sans aller-retour réseau superflu ;
// la lecture de la ligne utilisateur, filtrée par la RLS, confirme le jeton côté base.
export async function lireUtilisateurConnecte(): Promise<Utilisateur> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw traduire(error);
  if (!data.session) throw new ErreurNonAuthentifie();

  const ligne = verifier(
    await supabase
      .from("utilisateur")
      .select("id, nom_affichage")
      .eq("id", data.session.user.id)
      .maybeSingle(),
  );
  if (!ligne) throw new ErreurNonAuthentifie();

  return { ...ligne, email: data.session.user.email ?? "" };
}
