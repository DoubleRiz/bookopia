import { createClient } from "@supabase/supabase-js";
import type { Database } from "@bookopia/shared";

const url = import.meta.env.VITE_SUPABASE_URL;
const clePublique = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !clePublique) {
  throw new Error(
    "VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY doivent être définies dans .env",
  );
}

// Retour du lien de l'e-mail de réinitialisation (E3) : /mot-de-passe#access_token=…&type=recovery.
// supabase-js ouvre la session puis efface le fragment, et son événement PASSWORD_RECOVERY
// arrive après le premier loader. Le fragment est donc lu ici, avant createClient, et la marque
// gardée pour l'onglet : un rechargement de E3 garde le formulaire du nouveau mot de passe.
// Seul un retour sur E3 compte : le fragment d'un autre écran (lien de /confirmation) ne le concerne pas.
const CLE_RECUPERATION = "bookopia:recuperation";
const fragment = new URLSearchParams(
  window.location.pathname === "/mot-de-passe"
    ? window.location.hash.slice(1)
    : "",
);
if (fragment.get("type") === "recovery" && fragment.has("access_token")) {
  sessionStorage.setItem(CLE_RECUPERATION, "1");
}

// Code d'erreur d'un lien refusé par Supabase Auth (otp_expired : expiré ou déjà utilisé).
let erreurDuLien = fragment.get("error_code");

// Lu une seule fois : l'alerte ne vaut que pour le lien qui vient d'être ouvert, pas pour un
// retour sur E3 plus tard dans l'onglet.
export function lireErreurDuLien(): string | null {
  const code = erreurDuLien;
  erreurDuLien = null;
  return code;
}

export function recuperationEnCours(): boolean {
  return sessionStorage.getItem(CLE_RECUPERATION) !== null;
}

export function terminerRecuperation() {
  sessionStorage.removeItem(CLE_RECUPERATION);
}

// Seule la clé publique (anon) vit dans le front : ce que le Créateur peut lire ou écrire,
// ce sont la RLS et les droits de la base qui le décident.
export const supabase = createClient<Database>(url, clePublique);
