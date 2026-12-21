import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { EnteteAccueil } from "./Accueil";

// Le client Supabase exige des variables d'environnement : le rendu de l'en-tête n'en a pas besoin.
vi.mock("../supabase", () => ({ supabase: {} }));

function rendre(connecte: boolean) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <EnteteAccueil connecte={connecte} />
    </MemoryRouter>,
  );
}

it("sans session, propose de se connecter et de créer un compte", () => {
  const html = rendre(false);
  expect(html).toContain('href="/connexion"');
  expect(html).toContain("Se connecter");
  expect(html).toContain('href="/inscription"');
  expect(html).toContain("Créer un compte");
  expect(html).not.toContain('href="/livres"');
});

it("avec une session, mène aux livres sans proposer de compte", () => {
  const html = rendre(true);
  expect(html).toContain('href="/livres"');
  expect(html).not.toContain('href="/connexion"');
  expect(html).not.toContain('href="/inscription"');
});

// Le logo mène déjà à l'accueil : un lien « Accueil » sur l'accueil ne mènerait nulle part.
it.each([false, true])(
  "n'a pas de lien « Accueil » (session : %s)",
  (connecte) => {
    expect(rendre(connecte)).not.toContain(">Accueil<");
  },
);
