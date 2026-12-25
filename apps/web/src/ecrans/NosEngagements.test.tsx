import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { NosEngagements } from "./NosEngagements";

const page = renderToStaticMarkup(
  <MemoryRouter>
    <NosEngagements />
  </MemoryRouter>,
);

describe("NosEngagements", () => {
  it.each(["Accessible", "Vos photos restent les vôtres", "Juste ce qu"])(
    "présente l'engagement « %s »",
    (titre) => {
      expect(page).toContain(titre);
    },
  );

  // envoyer.ts enregistre prise_le et nom_fichier_origine : la page ne doit pas dire le contraire.
  it("dit ce qui est retiré des photos et ce qui est enregistré", () => {
    expect(page).toContain("le lieu de prise de vue n&#x27;est jamais envoyé");
    expect(page).toContain(
      "La date de prise de vue et le nom du fichier sont enregistrés",
    );
    expect(page).not.toContain("autres métadonnées");
  });

  // La politique de confidentialité supprime les comptes inactifs : la promesse le dit aussi.
  it("promet de ne rien supprimer, sauf un compte inactif", () => {
    expect(page).toContain("sans un geste explicite de votre part, sauf");
    expect(page).toContain("deux ans sans utilisation");
  });

  // La référence RGAA est une cible : la déclaration donne le résultat réel de l'audit.
  it("renvoie à la déclaration d'accessibilité", () => {
    expect(page).toContain('href="/accessibilite"');
  });

  it("a un seul titre principal et un seul main", () => {
    expect(page.match(/<h1/g)).toHaveLength(1);
    expect(page.match(/<main/g)).toHaveLength(1);
  });

  it("garde le pied de page, qui mène à elle-même", () => {
    expect(page).toContain('href="/nos-engagements"');
  });
});
