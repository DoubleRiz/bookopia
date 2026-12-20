import { Link } from "react-router";
import { Logo } from "./Logo";
import styles from "./PiedDePage.module.css";

// Pied des écrans publics et des écrans du Créateur hors plein cadre. Deux colonnes de liens :
// le produit, puis les pages d'information que la loi demande d'atteindre depuis le site,
// avec le plan du site (RGAA 12.1). Chaque colonne est une navigation nommée par son titre.
// Le lien d'accessibilité porte l'état de conformité, comme le demande le RGAA :
// il change avec la déclaration.
export function PiedDePage() {
  return (
    <footer className={styles.pied}>
      <div className={styles.colonnes}>
        <div className={styles.marque}>
          <Logo vers="/" />
          <p className={styles.devise}>
            Des livres photo prêts à imprimer, composés dans votre navigateur.
          </p>
        </div>

        <nav aria-labelledby="pied-bookopia">
          <h2 id="pied-bookopia" className={styles.titreColonne}>
            Bookopia
          </h2>
          <ul className={styles.liens}>
            <li>
              <Link to="/" className={styles.lien}>
                Accueil
              </Link>
            </li>
            <li>
              <Link to="/livres" className={styles.lien}>
                Mes livres
              </Link>
            </li>
            <li>
              <Link to="/nos-engagements" className={styles.lien}>
                Nos engagements
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="pied-informations">
          <h2 id="pied-informations" className={styles.titreColonne}>
            Informations sur le site
          </h2>
          <ul className={styles.liens}>
            <li>
              <Link to="/mentions-legales" className={styles.lien}>
                Mentions légales
              </Link>
            </li>
            <li>
              <Link to="/politique-de-confidentialite" className={styles.lien}>
                Politique de confidentialité
              </Link>
            </li>
            <li>
              <Link to="/accessibilite" className={styles.lien}>
                Accessibilité : partiellement conforme
              </Link>
            </li>
            <li>
              <Link to="/plan-du-site" className={styles.lien}>
                Plan du site
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <p className={styles.copyright}>© 2026 Bookopia</p>
    </footer>
  );
}
