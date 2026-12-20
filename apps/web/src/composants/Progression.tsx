import styles from "./Progression.module.css";

// Progression hachurée du design system (§12) : le natif pour la sémantique, le dessin de la
// maquette par-dessus. Hachures qui défilent tant que ça travaille ; à 100 %, aplat menthe.
export function Progression({
  max,
  valeur,
  libelle,
}: {
  max: number;
  valeur: number;
  libelle: string;
}) {
  return (
    <progress
      className={[styles.progression, valeur >= max && styles.terminee]
        .filter(Boolean)
        .join(" ")}
      max={max}
      value={valeur}
      aria-label={libelle}
    />
  );
}
