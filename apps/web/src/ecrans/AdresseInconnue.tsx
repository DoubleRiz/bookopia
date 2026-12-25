import { Link } from "react-router";
import { EtatVide } from "../composants/EtatVide";
import { Logo } from "../composants/Logo";
import styles from "./MentionsLegales.module.css";

// Adresse qui ne correspond à aucun écran. Hors enveloppe : on ne sait pas si le Visiteur est
// connecté, d'où les deux liens.
export function AdresseInconnue() {
  return (
    <div className={styles.ecran}>
      <header className={styles.entete}>
        <Logo vers="/" />
      </header>
      <main style={{ padding: "var(--espace-12) var(--espace-4)" }}>
        <EtatVide
          titre="Cette adresse ne mène nulle part"
          action={
            <>
              <Link to="/">Revenir à l'accueil</Link>
              <Link to="/livres">Retrouver mes livres</Link>
            </>
          }
        >
          Le lien est peut-être incomplet, ou l'écran a changé d'adresse.
        </EtatVide>
      </main>
    </div>
  );
}
