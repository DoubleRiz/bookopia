// Fenêtre où l'utilisateur choisit ses photos chez Google.
// Google interdit d'afficher le sélecteur dans une iframe : une fenêtre à part est la seule
// façon de le montrer depuis une application web. Elle est ouverte par l'application,
// centrée sur la sienne, et se ferme d'elle-même une fois la sélection validée (`/autoclose`).
const NOM = "bookopia-google-photos";
const LARGEUR = 1000;
const HAUTEUR = 720;

// Ce que la fenêtre utilise du navigateur : injectable pour les tests, qui tournent sans DOM.
export type Navigateur = Pick<
  Window,
  "open" | "screenX" | "screenY" | "outerWidth" | "outerHeight"
>;

// `/autoclose` saute l'écran « Terminé » de Google et ferme la fenêtre après la sélection.
export function adresseAutoclose(pickerUri: string) {
  return `${pickerUri.replace(/\/+$/, "")}/autoclose`;
}

// Taille fixe, centrée sur la fenêtre de l'application. Sur mobile, le navigateur
// ignore ces valeurs et ouvre un onglet.
export function caracteristiques(navigateur: Navigateur) {
  const gauche = Math.max(
    0,
    Math.round(navigateur.screenX + (navigateur.outerWidth - LARGEUR) / 2),
  );
  const haut = Math.max(
    0,
    Math.round(navigateur.screenY + (navigateur.outerHeight - HAUTEUR) / 2),
  );
  return `popup,width=${LARGEUR},height=${HAUTEUR},left=${gauche},top=${haut}`;
}

// Ouvre une fenêtre vide. À appeler dans le geste du clic : hors de ce geste, le navigateur
// la bloque et rend null. La page de Google n'aura pas accès à l'application (`opener`
// coupé), mais l'application garde la main sur la fenêtre pour la fermer.
export function reserverFenetre(
  navigateur: Navigateur = window,
): Window | null {
  const fenetre = navigateur.open("", NOM, caracteristiques(navigateur));
  if (fenetre) fenetre.opener = null;
  return fenetre;
}

// Affiche le sélecteur dans la fenêtre réservée si elle est encore ouverte, sinon en ouvre
// une. Rend null si le navigateur a bloqué l'ouverture : il faut alors un clic de l'utilisateur.
export function afficherSelecteur(
  pickerUri: string,
  reservee: Window | null = null,
  navigateur: Navigateur = window,
): Window | null {
  const fenetre =
    reservee && !reservee.closed ? reservee : reserverFenetre(navigateur);
  if (!fenetre) return null;
  fenetre.location.href = adresseAutoclose(pickerUri);
  fenetre.focus();
  return fenetre;
}

// Fermer une fenêtre déjà fermée, ou dont le navigateur a coupé le lien, ne fait rien.
export function fermerFenetre(fenetre: Window | null) {
  try {
    fenetre?.close();
  } catch {
    // Rien à faire : la fenêtre n'est plus joignable.
  }
}
