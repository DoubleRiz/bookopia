import { Link } from "react-router";
import { Logo } from "./Logo";
import styles from "./PiedDePage.module.css";

// Pied des écrans publics et des écrans du Créateur hors plein cadre. Deux colonnes de liens :
// le site (engagements, plan du site, RGAA 12.1), puis les pages d'information que la loi
// demande d'atteindre depuis le site. Chaque colonne est une navigation nommée par son titre.
// Pas de lien « Accueil » : le logo y mène déjà. Pas de « Mes livres » non plus : le pied ne
// connaît pas la session, et le Visiteur tomberait sur la connexion.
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

        <nav aria-labelledby="pied-site">
          <h2 id="pied-site" className={styles.titreColonne}>
            Le site
          </h2>
          <ul className={styles.liens}>
            <li>
              <Link to="/nos-engagements" className={styles.lien}>
                Nos engagements
              </Link>
            </li>
            <li>
              <Link to="/plan-du-site" className={styles.lien}>
                Plan du site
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
          </ul>
        </nav>
      </div>

      {/* L'année courante : une année écrite en dur se périme au 1er janvier. */}
      <p className={styles.copyright}>© {new Date().getFullYear()} Bookopia</p>
    </footer>
  );
}
