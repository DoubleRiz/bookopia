import { expect, test } from "@playwright/test";
import { creerLivreImporte } from "./parcours";

// Google simulé : la demande de jeton ouvre une fenêtre, comme celle du consentement.
const SCRIPT_SIMULE = `
  window.google = { accounts: { oauth2: { initTokenClient: () => ({
    requestAccessToken: () => window.open("about:blank", "consentement"),
  }) } } };
`;

// RGPD : charger le script donne l'adresse IP à Google, donc jamais sans un clic. La fenêtre
// attend un second clic, sinon Safari la bloque.
test("le script de Google ne se charge qu'à la demande du Créateur", async ({
  page,
}) => {
  let chargements = 0;
  await page.context().route("https://accounts.google.com/**", (route) => {
    chargements += 1;
    // Première tentative coupée : on vérifie aussi la reprise.
    return chargements === 1
      ? route.abort()
      : route.fulfill({
          contentType: "text/javascript",
          body: SCRIPT_SIMULE,
        });
  });

  // Un import depuis l'appareil ne contacte pas Google.
  await creerLivreImporte(page, 1);
  await page.getByRole("button", { name: "Importer des photos" }).click();
  const fenetre = page.getByRole("dialog", { name: "Importer des photos" });
  const depuisGoogle = fenetre.getByRole("button", {
    name: /Depuis Google Photos/,
  });
  await expect(depuisGoogle).toContainText("Google recevra votre adresse IP");
  expect(chargements).toBe(0);

  await depuisGoogle.click();
  await expect(fenetre.getByRole("alert")).toBeVisible();
  await fenetre.getByRole("button", { name: "Réessayer" }).click();

  const connexion = fenetre.getByRole("button", {
    name: /Se connecter à Google Photos/,
  });
  await expect(connexion).toBeVisible();
  expect(chargements).toBe(2);
  expect(page.context().pages()).toHaveLength(1);

  const consentement = page.waitForEvent("popup");
  await connexion.click();
  await consentement;
});
