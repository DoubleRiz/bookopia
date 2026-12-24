import { useEffect, useMemo, useState } from "react";
import {
  type ActionFunctionArgs,
  Form,
  type LoaderFunctionArgs,
  redirect,
  useActionData,
  useLoaderData,
  useNavigate,
  useNavigation,
  useSearchParams,
} from "react-router";
import { choisirGabaritsInterieurs, creerProjetSchema } from "@bookopia/shared";
import {
  listerGabaritsAApercevoir,
  listerGabaritsInterieurs,
  listerModeles,
  listerModelesAvecApercu,
} from "../api/catalogue";
import { ErreurBase } from "../api/client";
import { creerProjet } from "../api/projets";
import { ApercuModele } from "../composants/ApercuModele";
import {
  doublesPagesDApercu,
  photosParId,
} from "../composants/donneesApercuModele";
import { Bouton } from "../composants/Bouton";
import {
  CatalogueModeles,
  estPourPartirDeRien,
  nombreDeDoublesPages,
} from "../composants/CatalogueModeles";
import { Champ } from "../composants/Champ";
import { DoublePage } from "../composants/DoublePage";
import { Modale } from "../composants/Modale";
import { PHOTOS_EXEMPLE } from "../composants/photosExemple";
import { Squelette } from "../composants/Squelette";
import { mesures, policesDuTheme, preparerPolices } from "../polices";
import {
  erreurDeFormulaire,
  type ResultatFormulaire,
  sousSession,
  texteDuChamp,
} from "../session";
import styles from "./NouveauLivre.module.css";

const TITRE_PAR_DEFAUT = "Livre sans titre";
const SOUS_TITRE =
  "Le modèle sert de point de départ : votre livre n'en dépend plus ensuite.";

const PHOTOS_APERCU = photosParId(PHOTOS_EXEMPLE);

// Les gabarits intérieurs servent à l'aperçu : le livre de chaque modèle, tel que creer_projet le recevra.
export async function chargerNouveauLivre({ request }: LoaderFunctionArgs) {
  return sousSession(request, async () => {
    const [modeles, gabarits] = await Promise.all([
      listerModelesAvecApercu(),
      listerGabaritsAApercevoir(),
    ]);
    return { modeles, gabarits };
  });
}

// Le catalogue est relu ici plutôt que pris dans le formulaire : un modèle retiré entre-temps
// est refusé avec un message, et les gabarits choisis sont ceux du moment.
export async function actionNouveauLivre({
  request,
}: ActionFunctionArgs): Promise<ResultatFormulaire | Response> {
  return sousSession(request, async () => {
    const donnees = await request.formData();
    const modeleId = texteDuChamp(donnees, "modele");
    // Facultatif pour le Créateur, obligatoire pour la base : le titre par défaut est posé ici.
    const titre = texteDuChamp(donnees, "titre").trim() || TITRE_PAR_DEFAUT;

    let projetId: string;
    try {
      const [modeles, gabarits] = await Promise.all([
        listerModeles(),
        listerGabaritsInterieurs(),
      ]);
      const modele = modeles.find((candidat) => candidat.id === modeleId);
      if (!modele) {
        return {
          message: "Ce modèle n'est plus proposé. Choisissez-en un autre.",
        };
      }
      const entree = creerProjetSchema.safeParse({
        titre,
        modeleLivreId: modele.id,
        gabaritsInterieursIds: choisirGabaritsInterieurs(gabarits, modele),
      });
      if (!entree.success) {
        return {
          message: "Ce modèle ne peut pas être utilisé pour l'instant.",
        };
      }
      projetId = await creerProjet(entree.data);
    } catch (erreur) {
      // La base a refusé ce que le front croyait valide : catalogue incomplet, modèle retiré.
      if (
        erreur instanceof ErreurBase &&
        (erreur.code === "invalide" || erreur.code === "introuvable")
      ) {
        return {
          message: "Ce modèle ne peut pas être utilisé pour l'instant.",
        };
      }
      return erreurDeFormulaire(erreur);
    }
    // Un livre neuf est vide : on y entre, l'import est la suite naturelle.
    return redirect(`/livre/${projetId}`);
  });
}

// S1, surcouche adressée sur E4 : elle survit à un rechargement.
export function NouveauLivre() {
  const { modeles, gabarits } = useLoaderData<typeof chargerNouveauLivre>();
  const resultat = useActionData<typeof actionNouveauLivre>();
  const navigation = useNavigation();
  const navigate = useNavigate();
  // ?modele= : le modèle choisi sur la vitrine (E0), s'il est toujours proposé.
  const [parametres] = useSearchParams();
  const [selection, setSelection] = useState(
    modeles.find((candidat) => candidat.id === parametres.get("modele"))?.id ??
      modeles[0]?.id ??
      "",
  );

  // Le livre d'exemple de chaque modèle, calculé une fois par catalogue.
  const livres = useMemo(
    () =>
      new Map(
        modeles.map((candidat) => [
          candidat.id,
          doublesPagesDApercu(
            candidat,
            gabarits,
            estPourPartirDeRien(candidat) ? [] : PHOTOS_EXEMPLE,
          ),
        ]),
      ),
    [modeles, gabarits],
  );
  // Les textes d'exemple attendent leurs polices ; d'ici là, leurs cadres sont dessinés vides.
  // Prêtes pour une liste de polices précise : un catalogue rechargé avec un nouveau thème
  // attend les siennes, au lieu de mesurer une police pas encore chargée.
  const polices = useMemo(
    () => [
      ...new Set(
        modeles.flatMap((candidat) =>
          policesDuTheme(candidat.theme.typographie),
        ),
      ),
    ],
    [modeles],
  );
  const [policesPretes, setPolicesPretes] = useState<string[] | null>(null);
  useEffect(() => {
    let actif = true;
    preparerPolices(polices)
      .then(() => actif && setPolicesPretes(polices))
      // Sans polices, l'aperçu reste lisible : photos et cadres, sans les textes.
      .catch(() => undefined);
    return () => {
      actif = false;
    };
  }, [polices]);
  const mesuresPretes = policesPretes === polices ? mesures : null;
  // Sur chaque tuile, la première intérieure : c'est elle qui distingue les modèles.
  const apercus = useMemo(
    () =>
      new Map(
        modeles.map((candidat) => {
          const livre = livres.get(candidat.id) ?? [];
          const vitrine = livre[1] ?? livre[0];
          return [
            candidat.id,
            vitrine && (
              <DoublePage
                doublePage={vitrine}
                habillage={{ theme: candidat.theme, mesures: mesuresPretes }}
                photos={PHOTOS_APERCU}
              />
            ),
          ];
        }),
      ),
    [modeles, livres, mesuresPretes],
  );

  const enCours =
    navigation.state !== "idle" && navigation.formAction === "/livres/nouveau";
  const modele = modeles.find((candidat) => candidat.id === selection);
  const fermer = () => void navigate("/livres");

  return (
    <Modale
      large
      titre="Nouveau livre"
      sousTitre={SOUS_TITRE}
      onFermer={fermer}
    >
      {modeles.length === 0 ? (
        <>
          <p>Aucun modèle n'est proposé pour l'instant.</p>
          <div className={styles.actions}>
            <Bouton variante="secondaire" onClick={fermer}>
              Fermer
            </Bouton>
          </div>
        </>
      ) : (
        <Form
          method="post"
          action="/livres/nouveau"
          className={styles.formulaire}
        >
          {resultat?.message && (
            <p className={styles.erreurGlobale} role="alert">
              {resultat.message}
            </p>
          )}
          <CatalogueModeles
            modeles={modeles}
            name="modele"
            selection={selection}
            onChoisir={setSelection}
            apercus={apercus}
          />
          {modele && (
            <ApercuModele
              key={modele.id}
              nom={modele.nom}
              note={
                estPourPartirDeRien(modele)
                  ? "Cadres vides, à remplir de vos photos"
                  : "Photos et textes d'exemple"
              }
              doublesPages={livres.get(modele.id) ?? []}
              habillage={{ theme: modele.theme, mesures: mesuresPretes }}
              photos={PHOTOS_APERCU}
            />
          )}
          <Champ
            libelle="Titre du livre"
            name="titre"
            placeholder={TITRE_PAR_DEFAUT}
            aide="Facultatif · renommable partout"
            autoComplete="off"
          />
          {modele && (
            <div className={styles.copie}>
              <span className={styles.libelleCopie}>
                Ce que contiendra le livre
              </span>
              <p>
                {modele.theme ? `Thème ${modele.theme.nom} · ` : ""}
                {nombreDeDoublesPages(modele.nombre_doubles_pages_depart)}. Tout
                est modifiable dans le livre, sans effet sur le modèle.
              </p>
            </div>
          )}
          <div className={styles.actions}>
            <span className={styles.note}>Créé en brouillon</span>
            <Bouton type="button" variante="secondaire" onClick={fermer}>
              Annuler
            </Bouton>
            <Bouton type="submit" enCours={enCours}>
              Créer le livre
            </Bouton>
          </div>
        </Form>
      )}
    </Modale>
  );
}

// Le temps que le catalogue arrive : la surcouche s'ouvre déjà, avec la forme de la grille.
export function NouveauLivreEnChargement() {
  const navigate = useNavigate();
  return (
    <Modale
      large
      titre="Nouveau livre"
      sousTitre={SOUS_TITRE}
      onFermer={() => void navigate("/livres")}
    >
      <div className={styles.grilleChargement} aria-busy="true">
        {[0, 1, 2, 3].map((rang) => (
          <Squelette key={rang} largeur="100%" hauteur="140px" rayon="12px" />
        ))}
      </div>
    </Modale>
  );
}
