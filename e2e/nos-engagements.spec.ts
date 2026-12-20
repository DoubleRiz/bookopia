import { expect, test } from "@playwright/test";

// BK-138 : les engagements quittent l'accueil pour une page publique, atteinte depuis le pied de page.
test("le Visiteur lit les engagements depuis le pied de l'accueil", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Nos engagements" }),
  ).toHaveCount(0);

  await page
    .getByRole("navigation", { name: "Bookopia" })
    .getByRole("link", { name: "Nos engagements" })
    .click();

  await expect(page).toHaveURL(/\/nos-engagements$/);
  await expect(page).toHaveTitle(/Nos engagements/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Nos engagements" }),
  ).toBeFocused();
  for (const engagement of [
    "Accessible",
    "Vos photos restent les vôtres",
    "Juste ce qu'il faut",
  ]) {
    await expect(
      page.getByRole("heading", { level: 2, name: engagement }),
    ).toBeVisible();
  }
});

test("la page s'ouvre directement, sans compte", async ({ page }) => {
  await page.goto("/nos-engagements");
  await expect(
    page.getByRole("heading", { level: 1, name: "Nos engagements" }),
  ).toBeVisible();
});

// RGAA 10.11 : à 320 px, ni la page ni son pied ne font défiler de côté.
test("tient à 320 px sans défilement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  for (const adresse of ["/", "/nos-engagements"]) {
    await page.goto(adresse);
    const largeur = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(largeur, adresse).toBeLessThanOrEqual(320);
  }
});
