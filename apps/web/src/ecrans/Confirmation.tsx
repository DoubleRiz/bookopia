import { type ActionFunctionArgs, redirect, useFetcher } from "react-router";
import { renvoiConfirmationSchema } from "@bookopia/shared";
import {
  lireUtilisateurConnecte,
  renvoyerConfirmation,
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

export const ADRESSE_RENVOI_CONFIRMATION = "/confirmation/renvoi";

// Retour du lien de l'e-mail de confirmation. supabase-js a déjà lu le fragment (#access_token=…)
// et ouvert la session avant ce loader : le Créateur confirmé arrive directement sur ses livres.
// Sans session, le lien a été refusé (expiré, déjà servi) : l'écran propose d'en recevoir un autre.
export async function chargerConfirmation() {
  try {
    await lireUtilisateurConnecte();
  } catch (erreur) {
    if (erreur instanceof ErreurNonAuthentifie) return null;
    throw erreur;
  }
  return redirect("/livres");
}

// Action sans écran, appelée par RenvoiConfirmation : renvoie l'e-mail sans quitter l'écran courant.
export async function actionRenvoiConfirmation({
  request,
}: ActionFunctionArgs): Promise<ResultatFormulaire & { envoye?: string }> {
  const entree = renvoiConfirmationSchema.safeParse({
    email: texteDuChamp(await request.formData(), "email"),
  });
  if (!entree.success) {
    return erreursDeValidation(entree.error);
  }
  try {
    await renvoyerConfirmation(entree.data);
  } catch (erreur) {
    return erreurDeFormulaire(erreur);
  }
  return { envoye: entree.data.email };
}

// Renvoi de l'e-mail de confirmation, depuis l'inscription, la connexion ou un lien refusé.
// Avec `email`, l'adresse est déjà connue : un bouton suffit. Sans, le Créateur la saisit.
// La zone role="status" existe avant l'envoi : un lecteur d'écran annonce le texte qui s'y ajoute (RGAA 7.5).
export function RenvoiConfirmation({ email }: { email?: string }) {
  const fetcher = useFetcher<typeof actionRenvoiConfirmation>();
  const resultat = fetcher.data;

  return (
    <fetcher.Form
      method="post"
      action={ADRESSE_RENVOI_CONFIRMATION}
      className={styles.formulaire}
    >
      {email ? (
        <input type="hidden" name="email" value={email} />
      ) : (
        <Champ
          libelle="Adresse e-mail"
          name="email"
          type="email"
          autoComplete="email"
          required
          erreurs={resultat?.champs?.email}
        />
      )}
      {resultat?.message && (
        <p className={styles.erreurGlobale} role="alert">
          {resultat.message}
        </p>
      )}
      <p
        role="status"
        className={resultat?.envoye ? styles.confirmationGlobale : undefined}
      >
        {resultat?.envoye && `Nouvel e-mail envoyé à ${resultat.envoye}.`}
      </p>
      <Bouton
        type="submit"
        variante={email ? "secondaire" : "principal"}
        taille="grand"
        enCours={fetcher.state !== "idle"}
      >
        Renvoyer l'e-mail de confirmation
      </Bouton>
    </fetcher.Form>
  );
}

// Lien de confirmation refusé : expiré, déjà servi, ou ouvert sans fragment.
export function Confirmation() {
  return (
    <EcranVisiteur
      invite="Adresse déjà confirmée ?"
      libelleLien="Se connecter"
      vers="/connexion"
    >
      <div className={styles.titre}>
        <h1>Ce lien ne fonctionne plus</h1>
        <p className={styles.sousTitre}>
          Le lien de confirmation a expiré ou a déjà servi. Si vous avez déjà
          confirmé votre adresse, connectez-vous. Sinon, recevez un nouveau
          lien.
        </p>
      </div>
      <RenvoiConfirmation />
    </EcranVisiteur>
  );
}
