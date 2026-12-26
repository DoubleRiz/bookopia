import {
  type ActionFunctionArgs,
  Form,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router";
import {
  demandeReinitialisationSchema,
  nouveauMotDePasseSchema,
  REGLE_MOT_DE_PASSE,
} from "@bookopia/shared";
import {
  changerMotDePasse,
  demanderReinitialisation,
  etapeDeReinitialisation,
} from "../api/authentification";
import { ErreurNonAuthentifie } from "../api/client";
import { Bouton } from "../composants/Bouton";
import { Champ } from "../composants/Champ";
import {
  erreurDeFormulaire,
  erreursDeValidation,
  type ResultatFormulaire,
  texteDuChamp,
} from "../session";
import { EcranVisiteur } from "./EcranVisiteur";
import styles from "./Formulaire.module.css";

// Mêmes bornes que nouveauMotDePasseSchema et que minimum_password_length de supabase/config.toml.
const LONGUEUR_MIN_MOT_DE_PASSE = 8;
const LONGUEUR_MAX_MOT_DE_PASSE = 128;

export const chargerMotDePasse = etapeDeReinitialisation;

export type DonneesMotDePasse = Awaited<ReturnType<typeof chargerMotDePasse>>;

// Titre de l'onglet, selon l'étape (handle de la route).
export function titreMotDePasse(donnees?: DonneesMotDePasse) {
  return donnees?.etape === "nouveau"
    ? "Nouveau mot de passe"
    : "Mot de passe oublié";
}

type ResultatAction = ResultatFormulaire & { envoye?: string };

// Une adresse, deux formulaires : le champ caché « etape » dit lequel est soumis.
export async function actionMotDePasse({
  request,
}: ActionFunctionArgs): Promise<ResultatAction | Response> {
  const donnees = await request.formData();

  if (texteDuChamp(donnees, "etape") === "nouveau") {
    const entree = nouveauMotDePasseSchema.safeParse({
      motDePasse: texteDuChamp(donnees, "motDePasse"),
    });
    if (!entree.success) return erreursDeValidation(entree.error);
    try {
      await changerMotDePasse(entree.data);
    } catch (erreur) {
      // Session du lien refusée et fermée : le loader, relancé, affiche « lien refusé ».
      if (erreur instanceof ErreurNonAuthentifie) {
        return redirect("/mot-de-passe");
      }
      return erreurDeFormulaire(erreur);
    }
    return redirect("/livres");
  }

  const entree = demandeReinitialisationSchema.safeParse({
    email: texteDuChamp(donnees, "email"),
  });
  if (!entree.success) return erreursDeValidation(entree.error);
  try {
    await demanderReinitialisation(entree.data);
  } catch (erreur) {
    return erreurDeFormulaire(erreur);
  }
  return { envoye: entree.data.email };
}

// Première étape. La réponse est la même que l'adresse ait un compte ou non.
// La zone role="status" existe avant l'envoi : un lecteur d'écran annonce le texte qui s'y ajoute (RGAA 7.5).
function Demande({ lienRefuse }: { lienRefuse: boolean }) {
  const resultat = useActionData<typeof actionMotDePasse>();
  const enCours = useNavigation().state === "submitting";
  const envoye = resultat && "envoye" in resultat ? resultat.envoye : undefined;

  return (
    <>
      <div className={styles.titre}>
        <h1>Mot de passe oublié</h1>
        <p className={styles.sousTitre}>
          Indiquez l'adresse de votre compte : vous recevrez un lien pour
          choisir un nouveau mot de passe.
        </p>
      </div>
      <Form method="post" className={styles.formulaire}>
        <input type="hidden" name="etape" value="demande" />
        {lienRefuse && !envoye && !resultat?.message && (
          <p className={styles.erreurGlobale} role="alert">
            Ce lien ne fonctionne plus : il a expiré ou a déjà servi.
            Demandez-en un nouveau ci-dessous.
          </p>
        )}
        {resultat?.message && (
          <p className={styles.erreurGlobale} role="alert">
            {resultat.message}
          </p>
        )}
        <Champ
          libelle="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          erreurs={resultat?.champs?.email}
        />
        <p
          role="status"
          className={envoye ? styles.confirmationGlobale : undefined}
        >
          {envoye &&
            `Si un compte existe pour ${envoye}, un e-mail va partir. Ouvrez le lien qu'il contient pour choisir un nouveau mot de passe. Rien reçu d'ici quelques minutes ? Réessayez plus tard.`}
        </p>
        <Bouton type="submit" taille="grand" enCours={enCours}>
          Recevoir un lien
        </Bouton>
      </Form>
    </>
  );
}

// Seconde étape, depuis la session ouverte par le lien de l'e-mail.
function NouveauMotDePasse() {
  const resultat = useActionData<typeof actionMotDePasse>();
  const enCours = useNavigation().state === "submitting";

  return (
    <>
      <div className={styles.titre}>
        <h1>Choisir un nouveau mot de passe</h1>
        <p className={styles.sousTitre}>
          Vous retrouverez ensuite vos livres, sans vous reconnecter.
        </p>
      </div>
      <Form method="post" className={styles.formulaire}>
        <input type="hidden" name="etape" value="nouveau" />
        {resultat?.message && (
          <p className={styles.erreurGlobale} role="alert">
            {resultat.message}
          </p>
        )}
        <Champ
          libelle="Nouveau mot de passe"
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
          Enregistrer le mot de passe
        </Bouton>
      </Form>
    </>
  );
}

// E3. L'étape vient du loader : demande du lien, ou nouveau mot de passe au retour du lien.
export function MotDePasse() {
  const donnees = useLoaderData<typeof chargerMotDePasse>();

  return (
    <EcranVisiteur
      invite="Vous vous en souvenez ?"
      libelleLien="Se connecter"
      vers="/connexion"
    >
      {donnees.etape === "nouveau" ? (
        <NouveauMotDePasse />
      ) : (
        <Demande lienRefuse={donnees.lienRefuse} />
      )}
    </EcranVisiteur>
  );
}
