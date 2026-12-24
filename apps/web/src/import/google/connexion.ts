// Jeton d'accès à Google Photos, obtenu par Google Identity Services (token client).
// Il vit en mémoire du module, une heure au plus : rien n'est écrit dans le navigateur.
const SCRIPT = "https://accounts.google.com/gsi/client";
const SCOPE =
  "https://www.googleapis.com/auth/photospicker.mediaitems.readonly";
const MARGE_MS = 60_000;

// Pourquoi la connexion a échoué : l'utilisateur n'a pas la même chose à faire selon le cas.
export type MotifConnexion = "bloquee" | "fermee" | "refusee" | "indisponible";

export class ErreurConnexionGoogle extends Error {
  constructor(readonly motif: MotifConnexion) {
    super(`Connexion à Google impossible (${motif})`);
    this.name = "ErreurConnexionGoogle";
  }
}

// Types d'erreur de Google Identity Services. Une origine non déclarée dans la console Google
// arrive aussi en « popup_closed » : Google affiche son erreur dans la fenêtre, sans la transmettre.
function motifFenetre(type: string): MotifConnexion {
  if (type === "popup_failed_to_open") return "bloquee";
  if (type === "popup_closed") return "fermee";
  return "indisponible";
}

let jetonEnMemoire: { valeur: string; expireA: number } | null = null;
let scriptCharge: Promise<void> | null = null;

export function googleConfigure() {
  return Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);
}

// Vrai si la fenêtre de consentement peut s'ouvrir tout de suite, dans le geste du clic.
export function scriptGooglePret() {
  return Boolean(window.google);
}

// Chargé une seule fois, et seulement à la demande de l'utilisateur : ce chargement donne son
// adresse IP à Google. Il précède le clic qui ouvre la fenêtre de consentement : après une
// attente réseau, le navigateur pourrait la bloquer.
export function chargerScriptGoogle() {
  scriptCharge ??= new Promise<void>((fin, echec) => {
    const balise = document.createElement("script");
    balise.src = SCRIPT;
    balise.async = true;
    const echouer = () => {
      scriptCharge = null;
      balise.remove();
      echec(new ErreurConnexionGoogle("indisponible"));
    };
    // Un bloqueur de contenu peut servir un script vide : il se charge, mais sans Google.
    balise.onload = () => (scriptGooglePret() ? fin() : echouer());
    balise.onerror = echouer;
    document.head.append(balise);
  });
  return scriptCharge;
}

export function oublierJeton() {
  jetonEnMemoire = null;
}

// Vrai si `demanderJeton` répondra sans ouvrir la fenêtre de consentement de Google.
// Le clic reste alors libre d'ouvrir la fenêtre du sélecteur.
export function jetonDisponible() {
  return Boolean(
    jetonEnMemoire && jetonEnMemoire.expireA - Date.now() > MARGE_MS,
  );
}

export async function demanderJeton(): Promise<string> {
  if (jetonEnMemoire && jetonDisponible()) {
    return jetonEnMemoire.valeur;
  }
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  if (!clientId) throw new ErreurConnexionGoogle("indisponible");
  // Script déjà là : aucune attente, la fenêtre s'ouvre dans le geste du clic. Après une
  // attente, le navigateur peut la bloquer (Safari est le plus strict).
  if (!window.google) await chargerScriptGoogle();
  const google = window.google;
  if (!google) throw new ErreurConnexionGoogle("indisponible");

  return new Promise<string>((fin, echec) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        callback: (reponse) => {
          if (reponse.error || !reponse.access_token) {
            echec(
              new ErreurConnexionGoogle(
                reponse.error === "access_denied" ? "refusee" : "indisponible",
              ),
            );
            return;
          }
          jetonEnMemoire = {
            valeur: reponse.access_token,
            expireA: Date.now() + (reponse.expires_in ?? 0) * 1000,
          };
          fin(reponse.access_token);
        },
        error_callback: (erreur) =>
          echec(new ErreurConnexionGoogle(motifFenetre(erreur.type))),
      })
      .requestAccessToken();
  });
}
