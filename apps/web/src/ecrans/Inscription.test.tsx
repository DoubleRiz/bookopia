import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { Inscription } from "./Inscription";

// Le client Supabase exige des variables d'environnement : le rendu n'en a pas besoin.
vi.mock("../supabase", () => ({ supabase: {} }));

const page = renderToStaticMarkup(
  <RouterProvider
    router={createMemoryRouter(
      [{ path: "/inscription", element: <Inscription /> }],
      { initialEntries: ["/inscription"] },
    )}
  />,
);

// RGPD, art. 13 : la personne est informée au moment où elle donne ses données.
describe("Inscription", () => {
  it("renvoie vers la politique de confidentialité sous le formulaire", () => {
    const apresFormulaire = page.split("</form>")[1];
    expect(apresFormulaire).toContain('href="/politique-de-confidentialite"');
  });

  it("donne la règle complète du mot de passe avant l'envoi", () => {
    expect(page).toContain(
      "8 caractères minimum, dont une minuscule, une majuscule et un chiffre",
    );
  });

  // La base légale est l'exécution du service : aucun consentement à recueillir.
  it("ne demande pas de case à cocher", () => {
    expect(page).not.toContain('type="checkbox"');
  });
});
