import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Badge.module.css";

// Les sept tonalités du design system (§6) : elles couvrent tous les états.
export type Tonalite =
  | "neutre"
  | "enCours"
  | "attention"
  | "succes"
  | "erreur"
  | "inactif"
  | "final";

// Un état s'affiche par une pastille et un libellé, jamais par la couleur seule. La version
// mini se pose sur une vignette ou un cadre : 10 px, fond opaque, élévation de contact.
export function Badge({
  tonalite,
  mini = false,
  className,
  children,
  ...attributs
}: {
  tonalite: Tonalite;
  mini?: boolean;
  children: ReactNode;
} & HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      {...attributs}
      className={[
        styles.badge,
        styles[tonalite],
        mini && styles.mini,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className={styles.pastille} aria-hidden="true" />
      {children}
    </span>
  );
}
