import { expect, test } from "@playwright/test";

// S1 : chaque modèle se feuillette avant d'être choisi, et le Livre vierge permet de partir de rien.
test("le Créateur feuillette l'aperçu des modèles et part d'un livre vierge", async ({
  page,
}) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@bookopia.test`;

  await page.goto("/inscription");
  await page.getByLabel("Votre nom").fill("Créateur de test");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill("parcours-e2e-local");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.getByRole("button", { name: "Créer mon premier livre" }).click();

  const creation = page.getByRole("dialog", { name: "Nouveau livre" });
  const apercu = creation.getByRole("region", { name: /Aperçu du modèle/ });

  // Le premier modèle est choisi : son livre s'ouvre sur la couverture, photos posées.
  await expect(apercu).toHaveAccessibleName("Aperçu du modèle Généreux");
  await expect(apercu.getByText("Couverture · 1 sur 12")).toBeVisible();
  await expect(apercu.locator("image").first()).toBeAttached();
  await expect(
    apercu.getByRole("button", { name: "Précédente" }),
  ).toBeDisabled();

  // Le thème reste lié au livre : l'encart ne parle pas de copie.
  await expect(creation.getByText("Ce que contiendra le livre")).toBeVisible();
  await expect(
    creation.getByText("vous pourrez tout modifier ensuite"),
  ).toBeVisible();
  await expect(creation.getByText(/copié/)).toHaveCount(0);

  await apercu.getByRole("button", { name: "Suivante" }).click();
  await expect(apercu.getByText("Pages 2 et 3 · 2 sur 12")).toBeVisible();

  // Un autre modèle : l'aperçu repart de sa couverture.
  await creation.getByText("Raconté").click();
  await expect(apercu).toHaveAccessibleName("Aperçu du modèle Raconté");
  await expect(apercu.getByText("Couverture · 1 sur 12")).toBeVisible();

  // Le Livre vierge, en dernier : couverture, une intérieure, 4e.
  await creation.getByText("Livre vierge").click();
  await expect(
    creation.getByText("1 double page", { exact: true }),
  ).toBeVisible();
  await expect(apercu.getByText("Couverture · 1 sur 3")).toBeVisible();

  await creation.getByLabel("Titre du livre").fill("Mon livre à moi");
  await creation.getByRole("button", { name: "Créer le livre" }).click();
  await expect(page).toHaveURL(/\/livre\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("heading", { name: "Mon livre à moi" }),
  ).toBeVisible();
});
