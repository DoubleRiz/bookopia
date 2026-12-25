import { Link } from "react-router";
import { Logo } from "../composants/Logo";
import { PiedDePage } from "../composants/PiedDePage";
import lecture from "./MentionsLegales.module.css";
import styles from "./NosEngagements.module.css";

// Chaque phrase décrit ce que fait réellement l'application : une cible, jamais une conformité non auditée.
const ENGAGEMENTS: {
  reference: string;
  titre: string;
  points: string[];
  lien?: { vers: string; texte: string };
  teinte: string | undefined;
}[] = [
  {
    reference: "RGAA · WCAG 2.2 AA",
    titre: "Accessible",
    points: [
      "Contrastes vérifiés pour tous les textes.",
      "Tout ce qui se fait à la souris se fait aussi au clavier.",
      "Les animations s'arrêtent si votre système le demande.",
    ],
    // La référence est une cible : la déclaration donne le résultat réel de l'audit (BK-131).
    lien: {
      vers: "/accessibilite",
      texte: "Lire la déclaration d'accessibilité",
    },
    teinte: styles.ciel,
  },
  {
    reference: "RGPD",
    titre: "Vos photos restent les vôtres",
    points: [
      "Aucun traceur publicitaire, aucune mesure d'audience.",
      "Vos photos sont réencodées dans votre navigateur : le lieu de prise de vue n'est jamais envoyé. La date de prise de vue et le nom du fichier sont enregistrés avec chaque photo.",
      "Vos livres ne sont visibles que par vous.",
      "Rien n'est supprimé sans un geste explicite de votre part, sauf un compte resté deux ans sans utilisation, après un e-mail d'avertissement.",
    ],
    teinte: styles.beurre,
  },
  {
    reference: "Éco-conception",
    titre: "Juste ce qu'il faut",
    points: [
      "Chaque photo est réduite à la taille utile pour l'impression avant l'envoi.",
      "Le PDF se fabrique sur votre machine, sans serveur de rendu.",
      "L'éditeur de texte ne se charge que quand vous écrivez.",
    ],
    teinte: styles.menthe,
  },
];

// Page publique et statique, à côté des mentions légales : ce que Bookopia promet,
// et où vérifier chaque promesse.
export function NosEngagements() {
  return (
    <div className={lecture.ecran}>
      <header className={lecture.entete}>
        <Logo vers="/" />
      </header>

      <main className={styles.corps}>
        <h1 className={lecture.titre}>Nos engagements</h1>

        <ul className={styles.grille}>
          {ENGAGEMENTS.map((engagement) => (
            <li
              key={engagement.reference}
              className={[styles.engagement, engagement.teinte].join(" ")}
            >
              <span className={styles.reference}>{engagement.reference}</span>
              <h2 className={styles.titreEngagement}>{engagement.titre}</h2>
              <ul className={styles.points}>
                {engagement.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              {engagement.lien && (
                <Link to={engagement.lien.vers} className={styles.lien}>
                  {engagement.lien.texte}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </main>

      <PiedDePage />
    </div>
  );
}
