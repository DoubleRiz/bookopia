import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { PiedDePage } from "../composants/PiedDePage";
import { PolitiqueConfidentialite } from "./PolitiqueConfidentialite";

const page = renderToStaticMarkup(
  <MemoryRouter>
    <PolitiqueConfidentialite />
  </MemoryRouter>,
);

// RGPD, art. 13 : identité du responsable, données, finalités, base légale, durée, destinataires,
// transferts hors UE et droits doivent être donnés à la personne au moment de la collecte.
describe("PolitiqueConfidentialite", () => {
  it("nomme le responsable du traitement et un contact", () => {
    expect(page).toContain("Gautier Baleda");
    expect(page).toContain('href="mailto:gautier.baleda@gmail.com"');
  });

  it("liste les données collectées", () => {
    expect(page).toContain("adresse e-mail");
    expect(page).toContain("mot de passe");
    expect(page).toContain("nom d&#x27;affichage");
    expect(page).toContain("photos");
    expect(page).toContain("date de prise de vue");
  });

  // supabase-js garde la session dans le localStorage, supabase.ts une marque de réinitialisation
  // dans le sessionStorage, et Supabase Auth journalise chaque connexion.
  it("dit ce que le navigateur garde et ce que la connexion enregistre", () => {
    expect(page).toContain("session de connexion");
    expect(page).toContain("trois choses");
    expect(page).toContain("si vous réinitialisez");
    expect(page).toContain("adresse IP");
  });

  it("donne les finalités et les bases légales", () => {
    expect(page).toContain("Finalité");
    expect(page).toContain("exécution du service");
    expect(page).toContain("consentement");
  });

  // Les journaux protègent les comptes : ce n'est pas l'exécution du service, donc une base à part.
  it("donne la base légale des journaux de connexion", () => {
    expect(page).toContain("intérêt légitime");
    expect(page).toContain("art. 6.1.f");
  });

  it("indique la durée de conservation", () => {
    expect(page).toContain("Durée de conservation");
    expect(page).toContain("suppression");
    expect(page).toContain("deux ans sans utilisation");
    expect(page).toContain("e-mail d&#x27;avertissement");
    expect(page).toContain("journal des connexions 24 heures");
  });

  // Une sauvegarde manuelle survit à la suppression du compte : le Créateur doit le savoir.
  it("dit ce que deviennent les données dans les sauvegardes", () => {
    expect(page).toContain("contient encore les données effacées");
    expect(page).toContain("supprimée au plus tard 30 jours après");
  });

  it("explique ce que Google reçoit à l'import", () => {
    expect(page).toContain("Import depuis Google Photos");
    expect(page).toContain("adresse IP");
    expect(page).toContain("photospicker.mediaitems.readonly");
  });

  // ColonneGooglePhotos ne charge le script qu'au premier clic.
  it("dit que le script de Google ne se charge que sur demande", () => {
    expect(page).toContain(
      "seulement quand vous choisissez « Depuis Google Photos »",
    );
    expect(page).not.toContain("dès l&#x27;ouverture");
  });

  it("cite les destinataires, l'hébergement à Paris et les transferts hors UE", () => {
    expect(page).toContain("Supabase Pte. Ltd.");
    expect(page).toContain("Paris");
    expect(page).toContain("Vercel");
    expect(page).toContain("Singapour");
    expect(page).toContain("États-Unis");
  });

  it("affirme l'absence de traceur et de cookie publicitaire", () => {
    expect(page).toContain("aucun traceur");
  });

  it("dit comment exercer ses droits", () => {
    expect(page).toContain("Vos droits");
    expect(page).toContain("portabilité");
    expect(page).toContain("espace personnel");
    expect(page).toContain("limitation");
    expect(page).toContain("opposition");
    expect(page).toContain("retirez à tout moment votre consentement");
    expect(page).toContain("décision automatisée");
  });

  it("a un seul titre principal et un seul main", () => {
    expect(page.match(/<h1/g)).toHaveLength(1);
    expect(page.match(/<main/g)).toHaveLength(1);
  });

  it("garde le pied de page, qui mène à elle-même", () => {
    expect(page).toContain('href="/politique-de-confidentialite"');
  });
});

describe("PiedDePage", () => {
  it("mène à la politique de confidentialité", () => {
    const pied = renderToStaticMarkup(
      <MemoryRouter>
        <PiedDePage />
      </MemoryRouter>,
    );
    expect(pied).toContain('href="/politique-de-confidentialite"');
    expect(pied).toContain("Politique de confidentialité");
  });
});
