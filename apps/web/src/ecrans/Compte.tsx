import { useState } from "react";
import {
  type ActionFunctionArgs,
  Form,
  type LoaderFunctionArgs,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router";
import { modifierNomAffichageSchema } from "@bookopia/shared";
import { lireProfil, modifierNomAffichage } from "../api/compte";
import { Bouton } from "../composants/Bouton";
import { Champ } from "../composants/Champ";
import {
  erreurDeFormulaire,
  erreursDeValidation,
  type ResultatFormulaire,
  sousSession,
  texteDuChamp,
} from "../session";
import { ModaleSupprimerCompte } from "./SupprimerCompte";
import styles from "./Compte.module.css";

// Même borne que modifierNomAffichageSchema et la contrainte check de utilisateur.nom_affichage.
const LONGUEUR_MAX_NOM = 80;
const FORMAT_DATE = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });

export async function chargerCompte({ request }: LoaderFunctionArgs) {
  return sousSession(request, lireProfil);
}

type ResultatAction = ResultatFormulaire & { reussi?: true };

// Seul le nom d'affichage s'écrit ici. Après l'action, le loader de l'en-tête se relance :
// l'initiale de la pastille suit le nouveau nom.
export async function actionCompte({
  request,
}: ActionFunctionArgs): Promise<ResultatAction> {
  return sousSession(request, async () => {
    const donnees = await request.formData();
    const entree = modifierNomAffichageSchema.safeParse({
      nomAffichage: texteDuChamp(donnees, "nomAffichage"),
    });
    if (!entree.success) {
      return erreursDeValidation(entree.error);
    }
    try {
      await modifierNomAffichage(entree.data);
    } catch (erreur) {
      return erreurDeFormulaire(erreur);
    }
    return { reussi: true };
  });
}

// Page « Mon compte » : les informations du Créateur et la suppression du compte (BK-123),
// qui quitte le bas de la liste des livres pour une page qu'on trouve depuis l'en-tête.
export function Compte() {
  const profil = useLoaderData<typeof chargerCompte>();
  const resultat = useActionData<typeof actionCompte>();
  const enCours = useNavigation().state === "submitting";
  const [suppression, setSuppression] = useState(false);

  return (
    <>
      <h1>Mon compte</h1>

      <section className={styles.carte} aria-labelledby="titre-informations">
        <h2 id="titre-informations" className={styles.titreSection}>
          Vos informations
        </h2>
        <dl className={styles.informations}>
          <div>
            <dt>Adresse e-mail</dt>
            <dd className={styles.adresse}>{profil.email}</dd>
          </div>
          <div>
            <dt>Compte créé le</dt>
            <dd>{FORMAT_DATE.format(new Date(profil.cree_le))}</dd>
          </div>
        </dl>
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
            defaultValue={profil.nom_affichage}
            aide="Son initiale s'affiche dans l'en-tête de vos pages."
            erreurs={resultat?.champs?.nomAffichage}
          />
          <div className={styles.actions}>
            <Bouton type="submit" variante="secondaire" enCours={enCours}>
              Enregistrer le nom
            </Bouton>
            {/* Toujours présent, vide au départ : le lecteur d'écran annonce le texte qui y apparaît. */}
            <p role="status" className={styles.confirmation}>
              {resultat?.reussi && !enCours ? "Nom enregistré." : ""}
            </p>
          </div>
        </Form>
      </section>

      <section
        className={styles.zoneSuppression}
        aria-labelledby="titre-suppression"
      >
        <h2 id="titre-suppression" className={styles.titreSection}>
          Supprimer mon compte
        </h2>
        <p className={styles.texte}>
          Votre compte, tous vos livres, leurs photos et leurs exports sont
          effacés pour de bon. Rien ne pourra être récupéré.
        </p>
        <Bouton variante="secondaire" onClick={() => setSuppression(true)}>
          Supprimer mon compte
        </Bouton>
      </section>

      {suppression && (
        <ModaleSupprimerCompte onFermer={() => setSuppression(false)} />
      )}
    </>
  );
}
