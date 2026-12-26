import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";
import { Bouton } from "../composants/Bouton";
import {
  chargerScriptGoogle,
  demanderJeton,
  ErreurConnexionGoogle,
  googleConfigure,
  jetonDisponible,
  type MotifConnexion,
  oublierJeton,
  scriptGooglePret,
} from "../import/google/connexion";
import {
  afficherSelecteur,
  fermerFenetre,
  reserverFenetre,
} from "../import/google/fenetre";
import {
  attendreSelection,
  creerSession,
  ErreurGoogleNonAutorise,
  ErreurSelecteurExpire,
  listerMedias,
  supprimerSession,
  telecharger,
} from "../import/google/selecteur";
import type { Source } from "../import/importer";
import logoGooglePhotos from "../assets/google-photos.png";
import styles from "./ImportPhotos.module.css";

// Ce que la colonne remet à l'import. `terminer` supprime la session Google : les adresses
// des photos en dépendent, elle ne doit disparaître qu'une fois l'import fini.
export type SelectionGoogle = {
  sources: Source[];
  videosEcartees: number;
  terminer: () => Promise<void>;
};

type Etat =
  // Script de Google absent. `erreur` : le dernier chargement a échoué, le bouton le relance.
  | { nom: "repos"; erreur?: string }
  | { nom: "chargement" }
  // Script chargé : le prochain clic peut ouvrir une fenêtre.
  | { nom: "pret" }
  | { nom: "connexion" }
  // `ouverte` : faux si le navigateur a bloqué la fenêtre, un clic est alors nécessaire.
  | { nom: "attente"; pickerUri: string; ouverte: boolean }
  | { nom: "erreur"; message: string };

const MESSAGES_CONNEXION: Record<MotifConnexion, string> = {
  bloquee:
    "Votre navigateur a bloqué la fenêtre Google. Autorisez-la, puis réessayez.",
  fermee:
    "La fenêtre Google s'est fermée avant la fin de la connexion. Réessayez.",
  refusee:
    "L'accès à Google Photos a été refusé. Réessayez et acceptez la demande de Google.",
  indisponible:
    "Google est injoignable. Vérifiez votre connexion ou votre bloqueur de publicités, puis réessayez.",
};

function messageDErreur(erreur: unknown) {
  if (erreur instanceof ErreurSelecteurExpire) {
    return "Le sélecteur Google a expiré. Recommencez.";
  }
  if (erreur instanceof ErreurGoogleNonAutorise) {
    return "Votre accès à Google Photos a expiré. Reconnectez-vous.";
  }
  if (erreur instanceof ErreurConnexionGoogle) {
    return MESSAGES_CONNEXION[erreur.motif];
  }
  if (erreur instanceof Error) {
    return "Google Photos ne répond pas. Vérifiez votre connexion, puis réessayez.";
  }
  return "Google Photos ne répond pas. Réessayez dans un instant.";
}

function etatInitial(): Etat {
  return googleConfigure() && scriptGooglePret()
    ? { nom: "pret" }
    : { nom: "repos" };
}

const TITRES_ZONE = {
  repos: "Depuis Google Photos",
  chargement: "Chargement…",
  pret: "Se connecter à Google Photos",
};

const AIDES_ZONE = {
  repos: "Google recevra votre adresse IP.",
  chargement: "Google recevra votre adresse IP.",
  pret: "Une fenêtre Google va s'ouvrir.",
};

// Le changement de texte du bouton n'est pas toujours relu : un lecteur d'écran doit apprendre
// autrement qu'un second clic est attendu.
const ANNONCES_ZONE = {
  repos: "",
  chargement: "Chargement de Google Photos…",
  pret: "Google Photos est prêt. Activez de nouveau le bouton pour continuer.",
};

// Colonne de droite de E5 : le choix des photos se fait chez Google, dans une fenêtre que
// l'application ouvre elle-même (Google interdit l'iframe). Démontée, elle annule l'attente,
// ferme la fenêtre et supprime la session, sauf si la sélection est déjà remise.
export function ColonneGooglePhotos({
  onSelection,
}: {
  onSelection: (selection: SelectionGoogle) => void;
}) {
  const [etat, setEtat] = useState<Etat>(etatInitial);
  const controleur = useRef<AbortController | null>(null);
  const fenetre = useRef<Window | null>(null);
  const configure = googleConfigure();
  const idAide = useId();

  useEffect(
    () => () => {
      controleur.current?.abort();
      fermerFenetre(fenetre.current);
    },
    [],
  );

  if (!configure) {
    return <p className={styles.note}>Google Photos n'est pas configuré.</p>;
  }

  const annuler = () => {
    controleur.current?.abort();
    fermerFenetre(fenetre.current);
    fenetre.current = null;
    setEtat(etatInitial());
  };

  // Premier clic : charge le script de Google. La fenêtre attend un second clic, car le
  // navigateur (Safari surtout) bloque celle qui s'ouvre après une attente.
  const preparer = async () => {
    setEtat({ nom: "chargement" });
    try {
      await chargerScriptGoogle();
      setEtat({ nom: "pret" });
    } catch (erreur) {
      setEtat({ nom: "repos", erreur: messageDErreur(erreur) });
    }
  };

  // Dans le geste d'un clic : ramène la fenêtre au premier plan sans recharger le sélecteur
  // (la sélection en cours serait perdue), ou la rouvre si elle a été fermée.
  const ouvrir = (pickerUri: string) => {
    if (fenetre.current && !fenetre.current.closed) {
      fenetre.current.focus();
      return;
    }
    fenetre.current = afficherSelecteur(pickerUri);
    setEtat({ nom: "attente", pickerUri, ouverte: fenetre.current !== null });
  };

  const choisir = async () => {
    const mien = new AbortController();
    controleur.current = mien;
    // Le navigateur n'accorde qu'une fenêtre par clic. Si Google doit demander le
    // consentement, c'est sa fenêtre qui la prend ; sinon, celle du sélecteur est réservée
    // tout de suite, avant toute attente, et remplie dès que la session existe.
    fenetre.current = jetonDisponible() ? reserverFenetre() : null;
    setEtat({ nom: "connexion" });
    let jeton: string | undefined;
    let idSession: string | undefined;
    let remise = false;
    try {
      jeton = await demanderJeton();
      const session = await creerSession(jeton);
      idSession = session.id;
      if (mien.signal.aborted) return;
      fenetre.current = afficherSelecteur(session.pickerUri, fenetre.current);
      setEtat({
        nom: "attente",
        pickerUri: session.pickerUri,
        ouverte: fenetre.current !== null,
      });

      const fin = await attendreSelection(jeton, session, {
        signal: mien.signal,
      });
      if (!fin) return;
      const medias = await listerMedias(jeton, session.id);
      const photos = medias.filter((media) => media.type === "PHOTO");
      const jetonRemis = jeton;
      remise = true;
      // Normalement déjà fermée par Google (`/autoclose`) : on s'en assure.
      fermerFenetre(fenetre.current);
      fenetre.current = null;
      onSelection({
        sources: photos.map((media) => ({
          nom: media.mediaFile.filename,
          obtenir: () => telecharger(jetonRemis, media),
        })),
        videosEcartees: medias.length - photos.length,
        terminer: () =>
          supprimerSession(jetonRemis, session.id).catch(() => undefined),
      });
    } catch (erreur) {
      // Jeton refusé par Google (accès retiré) : le garder ferait échouer « Réessayer » en boucle.
      if (erreur instanceof ErreurGoogleNonAutorise) oublierJeton();
      if (!mien.signal.aborted) {
        fermerFenetre(fenetre.current);
        fenetre.current = null;
        setEtat({ nom: "erreur", message: messageDErreur(erreur) });
      }
    } finally {
      if (!remise && jeton && idSession) {
        void supprimerSession(jeton, idSession).catch(() => undefined);
      }
    }
  };

  const avancer = () => void (scriptGooglePret() ? choisir() : preparer());

  return (
    <>
      {/* Un seul bouton dont le texte change : le focus clavier ne se perd pas entre les deux
          clics. Pendant le chargement, il ignore les clics au lieu d'être désactivé. */}
      {(etat.nom === "repos" ||
        etat.nom === "chargement" ||
        etat.nom === "pret") && (
        <>
          {etat.nom === "repos" && etat.erreur && (
            <span className={styles.erreurColonne} role="alert">
              {etat.erreur}
            </span>
          )}
          <button
            type="button"
            className={styles.zone}
            aria-describedby={idAide}
            aria-disabled={etat.nom === "chargement" || undefined}
            onClick={etat.nom === "chargement" ? undefined : avancer}
          >
            <img className={styles.zoneIcone} src={logoGooglePhotos} alt="" />
            <span className={styles.zoneTitre}>{TITRES_ZONE[etat.nom]}</span>
            {/* À retirer une fois l'application validée par Google. */}
            <span className={styles.zoneAide}>
              Réservé aux utilisateurs de test
            </span>
          </button>
          <span className={styles.annonce} role="status">
            {ANNONCES_ZONE[etat.nom]}
          </span>
          {/* Nouvel onglet : quitter l'écran perdrait les fichiers déjà choisis. */}
          <p className={styles.zoneAide}>
            <span id={idAide}>{AIDES_ZONE[etat.nom]}</span>{" "}
            <Link to="/politique-de-confidentialite" target="_blank">
              Politique de confidentialité (nouvel onglet)
            </Link>
          </p>
        </>
      )}
      {etat.nom === "connexion" && (
        <Bouton type="button" disabled enCours>
          Connexion à Google…
        </Bouton>
      )}
      {etat.nom === "attente" && (
        <>
          <span className={styles.zoneAide} role="status">
            {etat.ouverte
              ? "Choisissez vos photos dans la fenêtre Google Photos. Elle se fermera d'elle-même."
              : "Connecté à Google. Ouvrez Google Photos pour choisir vos photos."}
          </span>
          <Bouton
            type="button"
            variante={etat.ouverte ? "secondaire" : "principal"}
            onClick={() => ouvrir(etat.pickerUri)}
          >
            {etat.ouverte
              ? "Afficher la fenêtre Google Photos"
              : "Ouvrir Google Photos"}
          </Bouton>
          <Bouton type="button" variante="tertiaire" onClick={annuler}>
            Annuler
          </Bouton>
        </>
      )}
      {etat.nom === "erreur" && (
        <>
          <span className={styles.erreurColonne} role="alert">
            {etat.message}
          </span>
          <Bouton type="button" onClick={() => void choisir()}>
            Réessayer
          </Bouton>
        </>
      )}
    </>
  );
}
