import { expect, test } from "@playwright/test";
import { MOT_DE_PASSE } from "./parcours";

// Un compte neuf par exécution : la suppression ne touche que lui.
test("le Créateur consulte son compte, change son nom puis supprime son compte", async ({
  page,
}) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@bookopia.test`;

  await page.goto("/inscription");
  await page.getByLabel("Votre nom").fill("Créateur de test");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Aucun livre pour l'instant")).toBeVisible();

  // La suppression a quitté la liste des livres.
  await expect(
    page.getByRole("button", { name: "Supprimer mon compte" }),
  ).toHaveCount(0);

  // La pastille de l'en-tête mène au compte.
  await page
    .getByRole("link", {
      name: "Mon compte, connecté en tant que Créateur de test",
    })
    .click();
  await expect(page).toHaveURL("/compte");
  await expect(page).toHaveTitle("Mon compte · Bookopia");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Mon compte",
  );
  await expect(page.getByText(email)).toBeVisible();

  // Un nom vide est refusé sous le champ.
  const nom = page.getByLabel("Votre nom");
  await expect(nom).toHaveValue("Créateur de test");
  await nom.fill("   ");
  await page.getByRole("button", { name: "Enregistrer le nom" }).click();
  await expect(nom).toHaveAttribute("aria-invalid", "true");

  // Le nouveau nom s'enregistre, et l'en-tête le reprend.
  await nom.fill("Zoé");
  await page.getByRole("button", { name: "Enregistrer le nom" }).click();
  await expect(page.getByRole("status")).toHaveText("Nom enregistré.");
  await expect(
    page.getByRole("link", { name: "Mon compte, connecté en tant que Zoé" }),
  ).toHaveText("Z");
  await page.reload();
  await expect(page.getByLabel("Votre nom")).toHaveValue("Zoé");

  // Confirmation forte : le bouton reste inactif tant que le mot n'est pas tapé.
  await page.getByRole("button", { name: "Supprimer mon compte" }).click();
  const modale = page.getByRole("dialog", { name: "Supprimer mon compte ?" });
  const confirmer = modale.getByRole("button", {
    name: "Supprimer mon compte",
  });
  await expect(confirmer).toBeDisabled();
  await modale.getByLabel(/Pour confirmer/).fill("supprim");
  await expect(confirmer).toBeDisabled();

  // Annuler ne supprime rien.
  await modale.getByRole("button", { name: "Annuler" }).click();
  await expect(modale).toBeHidden();
  await expect(page).toHaveURL("/compte");

  await page.getByRole("button", { name: "Supprimer mon compte" }).click();
  await modale.getByLabel(/Pour confirmer/).fill("supprimer");
  await confirmer.click();
  await expect(page).toHaveURL("/");

  // Le compte n'existe plus : la connexion est refusée.
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/connexion/);
});
