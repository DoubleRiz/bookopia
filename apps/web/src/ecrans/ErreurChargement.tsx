import {
  isRouteErrorResponse,
  Link,
  useRevalidator,
  useRouteError,
} from "react-router";
import { ErreurReseau } from "../api/client";
import { Banniere } from "../composants/Banniere";
import { Bouton } from "../composants/Bouton";
import { EtatVide } from "../composants/EtatVide";

// État « erreur de chargement » : bannière + Réessayer, dans l'enveloppe de l'écran qui a échoué.
// La session expirée n'arrive jamais ici : sousSession l'a déjà changée en redirection.
export function ErreurChargement() {
  const erreur = useRouteError();
  const { revalidate, state } = useRevalidator();

  // Réessayer n'y changerait rien : le livre n'existe pas, ou n'est pas à lui.
  if (isRouteErrorResponse(erreur) && erreur.status === 404) {
    return (
      <div style={{ padding: "var(--espace-12) var(--espace-4)" }}>
        <EtatVide
          titre="Livre introuvable"
          action={<Link to="/livres">Retrouver mes livres</Link>}
        >
          Ce livre n'existe pas, ou plus.
        </EtatVide>
      </div>
    );
  }

  const titre =
    erreur instanceof ErreurReseau
      ? "Le serveur ne répond pas"
      : "Le chargement a échoué";
  const detail =
    erreur instanceof ErreurReseau
      ? "Vérifiez votre connexion, puis réessayez."
      : "Ce n'est pas de votre fait. Réessayez dans un instant.";

  return (
    <Banniere
      titre={titre}
      action={
        <Bouton
          variante="secondaire"
          enCours={state === "loading"}
          onClick={() => void revalidate()}
        >
          Réessayer
        </Bouton>
      }
    >
      {detail}
    </Banniere>
  );
}
