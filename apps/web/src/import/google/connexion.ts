// Jeton d'accès à Google Photos, obtenu par Google Identity Services (token client).
// Il vit en mémoire du module, une heure au plus : rien n'est écrit dans le navigateur.
const SCRIPT = "https://accounts.google.com/gsi/client";
const SCOPE =
  "https://www.googleapis.com/auth/photospicker.mediaitems.readonly";
const MARGE_MS = 60_000;

export class ErreurConnexionGoogle extends Error {
  constructor() {
    super("Connexion à Google impossible");
    this.name = "ErreurConnexionGoogle";
  }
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
      echec(new ErreurConnexionGoogle());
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
  if (!clientId) throw new ErreurConnexionGoogle();
  await chargerScriptGoogle();
  const google = window.google;
  if (!google) throw new ErreurConnexionGoogle();

  return new Promise<string>((fin, echec) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: clientId,
        scope: SCOPE,
        callback: (reponse) => {
          if (reponse.error || !reponse.access_token) {
            echec(new ErreurConnexionGoogle());
            return;
          }
          jetonEnMemoire = {
            valeur: reponse.access_token,
            expireA: Date.now() + (reponse.expires_in ?? 0) * 1000,
          };
          fin(reponse.access_token);
        },
        // Fenêtre fermée ou bloquée par le navigateur.
        error_callback: () => echec(new ErreurConnexionGoogle()),
      })
      .requestAccessToken();
  });
}
