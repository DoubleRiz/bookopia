import { useEffect, useRef } from "react";
import {
  type ActionFunctionArgs,
  Form,
  Link,
  redirect,
  useActionData,
  useMatches,
  useNavigation,
} from "react-router";
import { inscriptionSchema } from "@bookopia/shared";
import { inscrire } from "../api/authentification";
import { Bouton } from "../composants/Bouton";
import { Champ } from "../composants/Champ";
import {
  adresseDeRetour,
  erreurDeFormulaire,
  erreursDeValidation,
  REGLE_MOT_DE_PASSE,
  type ResultatFormulaire,
  texteDuChamp,
} from "../session";
import { RenvoiConfirmation } from "./Confirmation";
import { EcranVisiteur } from "./EcranVisiteur";
import { composerTitre } from "./titreDePage";
import styles from "./Formulaire.module.css";

// Mêmes bornes que inscriptionSchema et que minimum_password_length de supabase/config.toml.
const LONGUEUR_MIN_MOT_DE_PASSE = 8;
const LONGUEUR_MAX_MOT_DE_PASSE = 128;
const LONGUEUR_MAX_NOM = 80;

export async function actionInscription({
  request,
}: ActionFunctionArgs): Promise<ResultatFormulaire | Response> {
  const donnees = await request.formData();
  const entree = inscriptionSchema.safeParse({
    nomAffichage: texteDuChamp(donnees, "nomAffichage"),
    email: texteDuChamp(donnees, "email"),
    motDePasse: texteDuChamp(donnees, "motDePasse"),
  });
  if (!entree.success) {
    return erreursDeValidation(entree.error);
  }
  try {
    const { confirmationRequise } = await inscrire(entree.data);
    if (confirmationRequise) {
      return { emailAConfirmer: entree.data.email };
    }
  } catch (erreur) {
    return erreurDeFormulaire(erreur);
  }
  return redirect(adresseDeRetour(request));
}

// L'écran change sans changer d'adresse : l'adresse ne voyage pas dans l'URL, et un rechargement
// ramène au formulaire. Le focus et le titre de l'onglet suivent donc ce changement ici, comme
// useFocusDePage et useTitreDePage le font à chaque navigation (RGAA 7.5 et 8.6).
function useSuiviDuChangement(emailAConfirmer: string | undefined) {
  const titreEcran = composerTitre(useMatches());
  const precedent = useRef(emailAConfirmer);

  useEffect(() => {
    document.title = emailAConfirmer
      ? `Vérifiez votre boîte mail · ${titreEcran}`
      : titreEcran;
  }, [emailAConfirmer, titreEcran]);

  useEffect(() => {
    if (precedent.current === emailAConfirmer) return;
    precedent.current = emailAConfirmer;
    const titre = document.querySelector<HTMLElement>("h1");
    if (!titre) return;
    titre.tabIndex = -1;
    titre.focus();
  }, [emailAConfirmer]);
}

// Inscription reçue, confirmation d'e-mail attendue (projet hébergé) : sans ce panneau, le Créateur
// était renvoyé à la connexion sans savoir qu'un e-mail l'attendait.
function VerifiezVotreBoite({ email }: { email: string }) {
  return (
    <>
      <div className={styles.titre}>
        <h1>Vérifiez votre boîte mail</h1>
        <p className={styles.sousTitre}>
          Nous avons envoyé un lien de confirmation à{" "}
          <span className={styles.adresse}>{email}</span>. Ouvrez-le pour
          activer votre compte : vous arriverez directement sur vos livres.
        </p>
        <p className={styles.sousTitre}>
          Rien reçu au bout de quelques minutes ? Regardez dans les courriers
          indésirables, ou demandez un nouvel e-mail.
        </p>
      </div>
      <RenvoiConfirmation email={email} />
      <p className={styles.sousTitre}>
        Ce n'est pas la bonne adresse ?{" "}
        <Link to="/inscription">Recommencer l'inscription</Link>
      </p>
    </>
  );
}

// E2.
export function Inscription() {
  const resultat = useActionData<typeof actionInscription>();
  const enCours = useNavigation().state === "submitting";
  const emailAConfirmer = resultat?.emailAConfirmer;
  useSuiviDuChangement(emailAConfirmer);

  if (emailAConfirmer) {
    return (
      <EcranVisiteur
        invite="Adresse confirmée ?"
        libelleLien="Se connecter"
        vers="/connexion"
      >
        <VerifiezVotreBoite email={emailAConfirmer} />
      </EcranVisiteur>
    );
  }

  return (
    <EcranVisiteur
      invite="Déjà un compte ?"
      libelleLien="Se connecter"
      vers="/connexion"
    >
      <div className={styles.titre}>
        <h1>Créer un compte</h1>
        <p className={styles.sousTitre}>
          Il suffit d'un e-mail pour composer votre premier livre.
        </p>
      </div>
      <Form method="post" className={styles.formulaire}>
        {resultat?.message && (
          <p className={styles.erreurGlobale} role="alert">
            {resultat.message}
          </p>
        )}
        <Champ
          libelle="Votre nom"
          name="nomAffichage"
          autoComplete="name"
          required
          maxLength={LONGUEUR_MAX_NOM}
          erreurs={resultat?.champs?.nomAffichage}
        />
        <Champ
          libelle="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          erreurs={resultat?.champs?.email}
        />
        <Champ
          libelle="Mot de passe"
          name="motDePasse"
          type="password"
          autoComplete="new-password"
          required
          minLength={LONGUEUR_MIN_MOT_DE_PASSE}
          maxLength={LONGUEUR_MAX_MOT_DE_PASSE}
          // Le refus redonne la règle : l'aide s'efface pour ne pas la dire deux fois.
          aide={resultat?.champs?.motDePasse ? undefined : REGLE_MOT_DE_PASSE}
          erreurs={resultat?.champs?.motDePasse}
        />
        <Bouton type="submit" taille="grand" enCours={enCours}>
          Créer mon compte
        </Bouton>
      </Form>
      {/* RGPD, art. 13 : information au moment de la collecte. Pas de case à cocher : la base
          légale est l'exécution du service, pas le consentement. */}
      <p className={styles.sousTitre}>
        Vos données servent à créer votre compte et vos livres. Pour en savoir
        plus, lisez la{" "}
        <Link to="/politique-de-confidentialite">
          politique de confidentialité
        </Link>
        .
      </p>
    </EcranVisiteur>
  );
}
