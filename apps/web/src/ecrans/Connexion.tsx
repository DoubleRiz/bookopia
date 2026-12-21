import {
  type ActionFunctionArgs,
  Form,
  Link,
  redirect,
  useActionData,
  useNavigation,
} from "react-router";
import { connexionSchema } from "@bookopia/shared";
import { connecter, ErreurAuthentification } from "../api/authentification";
import { Bouton } from "../composants/Bouton";
import { Champ } from "../composants/Champ";
import {
  adresseDeRetour,
  erreurDeFormulaire,
  erreursDeValidation,
  type ResultatFormulaire,
  texteDuChamp,
} from "../session";
import { RenvoiConfirmation } from "./Confirmation";
import { EcranVisiteur } from "./EcranVisiteur";
import styles from "./Formulaire.module.css";

export async function actionConnexion({
  request,
}: ActionFunctionArgs): Promise<ResultatFormulaire | Response> {
  const donnees = await request.formData();
  const entree = connexionSchema.safeParse({
    email: texteDuChamp(donnees, "email"),
    motDePasse: texteDuChamp(donnees, "motDePasse"),
  });
  if (!entree.success) {
    return erreursDeValidation(entree.error);
  }
  try {
    await connecter(entree.data);
  } catch (erreur) {
    const resultat = erreurDeFormulaire(erreur);
    // Compte créé mais adresse jamais confirmée : l'écran propose de renvoyer l'e-mail.
    if (
      erreur instanceof ErreurAuthentification &&
      erreur.code === "email_not_confirmed"
    ) {
      return { ...resultat, emailAConfirmer: entree.data.email };
    }
    return resultat;
  }
  return redirect(adresseDeRetour(request));
}

// E1. Pas de règle de longueur ici : la refuser trahirait la règle d'inscription.
export function Connexion() {
  const resultat = useActionData<typeof actionConnexion>();
  const enCours = useNavigation().state === "submitting";

  return (
    <EcranVisiteur
      invite="Pas encore de compte ?"
      libelleLien="Créer un compte"
      vers="/inscription"
    >
      <div className={styles.titre}>
        <h1>Se connecter</h1>
        <p className={styles.sousTitre}>Vos livres vous attendent.</p>
      </div>
      <Form method="post" className={styles.formulaire}>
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
        <Champ
          libelle="Mot de passe"
          name="motDePasse"
          type="password"
          autoComplete="current-password"
          required
          erreurs={resultat?.champs?.motDePasse}
        />
        <p className={styles.sousTitre}>
          <Link to="/mot-de-passe">Mot de passe oublié ?</Link>
        </p>
        <Bouton type="submit" taille="grand" enCours={enCours}>
          Se connecter
        </Bouton>
      </Form>
      {resultat?.emailAConfirmer && (
        <RenvoiConfirmation email={resultat.emailAConfirmer} />
      )}
    </EcranVisiteur>
  );
}
