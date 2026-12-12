import { useId, useState } from "react";
import type { DoublePageDuLivre } from "../api/doublesPages";
import styles from "./ApercuModele.module.css";
import { Bouton } from "./Bouton";
import {
  DoublePage,
  type Habillage,
  libelleDoublePage,
  type PhotoAffichee,
} from "./DoublePage";

// Le livre que donnerait un modèle, feuilleté double page par double page. Le parent le remonte
// (key) quand le modèle change : on repart de la couverture.
export function ApercuModele({
  nom,
  note,
  doublesPages,
  habillage,
  photos,
}: {
  nom: string;
  // Ce que montre le dessin : des exemples, ou des cadres vides.
  note: string;
  doublesPages: DoublePageDuLivre[];
  habillage: Habillage;
  photos: Map<string, PhotoAffichee>;
}) {
  const titreId = useId();
  const [rang, setRang] = useState(0);
  const courante = doublesPages[rang];
  if (!courante) return null;
  const libelle = libelleDoublePage(courante.role, courante.position);

  return (
    <section className={styles.apercu} aria-labelledby={titreId}>
      <div className={styles.entete}>
        <h3 id={titreId} className={styles.titre}>
          Aperçu du modèle {nom}
        </h3>
        <span className={styles.note}>{note}</span>
      </div>
      <DoublePage doublePage={courante} habillage={habillage} photos={photos} />
      <div className={styles.navigation}>
        <Bouton
          type="button"
          variante="secondaire"
          taille="petit"
          disabled={rang === 0}
          onClick={() => setRang(rang - 1)}
        >
          <span aria-hidden="true">←</span> Précédente
        </Bouton>
        {/* Annoncé à chaque page tournée : le dessin seul ne dit pas où l'on est. */}
        <p className={styles.position} aria-live="polite">
          {libelle} · {rang + 1} sur {doublesPages.length}
        </p>
        <Bouton
          type="button"
          variante="secondaire"
          taille="petit"
          disabled={rang === doublesPages.length - 1}
          onClick={() => setRang(rang + 1)}
        >
          Suivante <span aria-hidden="true">→</span>
        </Bouton>
      </div>
    </section>
  );
}
