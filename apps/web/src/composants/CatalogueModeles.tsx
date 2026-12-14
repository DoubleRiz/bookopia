import type { Tables } from "@bookopia/shared";
import type { ReactNode } from "react";
import styles from "./CatalogueModeles.module.css";

type ModeleAffiche = Pick<
  Tables<"modele_livre">,
  "id" | "nom" | "nombre_doubles_pages_depart"
>;

// Sans dessin d'aperçu, chaque modèle prend une teinte pastel, à tour de rôle.
const TEINTES = [
  "var(--couleur-ciel)",
  "var(--couleur-rose)",
  "var(--couleur-menthe)",
  "var(--couleur-beurre)",
];

// « 10 doubles pages », « 1 double page » : sur la vitrine comme à la création.
export function nombreDeDoublesPages(nombre: number): string {
  return nombre > 1 ? `${nombre} doubles pages` : `${nombre} double page`;
}

// Le Livre vierge, pour partir de rien : le seul modèle à une intérieure. Il se montre vide.
// Un choix d'affichage seulement, pas une règle métier : la base ne traite pas ce modèle à part,
// creer_projet le copie comme les autres.
export function estPourPartirDeRien(
  modele: Pick<ModeleAffiche, "nombre_doubles_pages_depart">,
): boolean {
  return modele.nombre_doubles_pages_depart === 1;
}

// Choix d'un modèle, sans rien savoir de la création : le même catalogue servira sur la vitrine (E0).
// `apercus` : le dessin de chaque modèle, par identifiant, à la place de sa teinte.
export function CatalogueModeles({
  modeles,
  name,
  selection,
  onChoisir,
  apercus,
}: {
  modeles: ModeleAffiche[];
  name: string;
  selection: string;
  onChoisir: (id: string) => void;
  apercus?: Map<string, ReactNode>;
}) {
  return (
    <fieldset className={styles.catalogue}>
      <legend className={styles.legende}>Modèle</legend>
      <ul className={styles.grille}>
        {modeles.map((modele, rang) => {
          const apercu = apercus?.get(modele.id);
          return (
            <li key={modele.id}>
              <label className={styles.tuile}>
                <input
                  type="radio"
                  name={name}
                  value={modele.id}
                  checked={modele.id === selection}
                  onChange={() => onChoisir(modele.id)}
                  className={styles.choix}
                />
                <span
                  className={[styles.apercu, apercu && styles.dessin]
                    .filter(Boolean)
                    .join(" ")}
                  style={
                    apercu
                      ? undefined
                      : { background: TEINTES[rang % TEINTES.length] }
                  }
                  aria-hidden="true"
                >
                  {apercu}
                  <span className={styles.coche}>✓</span>
                </span>
                <span className={styles.nom}>{modele.nom}</span>
                <span className={styles.pages}>
                  {nombreDeDoublesPages(modele.nombre_doubles_pages_depart)}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
