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
