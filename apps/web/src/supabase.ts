import { createClient } from "@supabase/supabase-js";
import type { Database } from "@bookopia/shared";

const url = import.meta.env.VITE_SUPABASE_URL;
const clePublique = import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !clePublique) {
  throw new Error(
    "VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY doivent être définies dans .env",
  );
}

// Retour du lien de l'e-mail de réinitialisation (E3) : #access_token=…&type=recovery.
// supabase-js ouvre la session puis efface le fragment, et son événement PASSWORD_RECOVERY
// arrive après le premier loader. Le fragment est donc lu ici, avant createClient, et la marque
// gardée pour l'onglet : un rechargement de E3 garde le formulaire du nouveau mot de passe.
const CLE_RECUPERATION = "bookopia:recuperation";
const fragment = new URLSearchParams(window.location.hash.slice(1));
if (fragment.get("type") === "recovery") {
  sessionStorage.setItem(CLE_RECUPERATION, "1");
}

// Code d'erreur d'un lien refusé par Supabase Auth (otp_expired : expiré ou déjà utilisé).
export const erreurDuLienRecu = fragment.get("error_code");

export function recuperationEnCours(): boolean {
  return sessionStorage.getItem(CLE_RECUPERATION) !== null;
}

export function terminerRecuperation() {
  sessionStorage.removeItem(CLE_RECUPERATION);
}

// Seule la clé publique (anon) vit dans le front : ce que le Créateur peut lire ou écrire,
// ce sont la RLS et les droits de la base qui le décident.
export const supabase = createClient<Database>(url, clePublique);
