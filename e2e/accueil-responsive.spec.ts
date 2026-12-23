import { expect, test } from "@playwright/test";

// De 400 à 900 px, les trois étapes restaient côte à côte, quelques mots par ligne.
test("l'accueil empile ses étapes sur un écran étroit", async ({ page }) => {
  await page.goto("/");
  const etapes = page
    .getByRole("region", { name: "Comment ça marche" })
    .getByRole("listitem");
  await expect(etapes).toHaveCount(3);

  for (const largeur of [320, 414, 560, 768, 899]) {
    await page.setViewportSize({ width: largeur, height: 900 });
    const abscisses = await etapes.evaluateAll((liste) =>
      liste.map((etape) => etape.getBoundingClientRect().left),
    );
    expect(new Set(abscisses).size, `${largeur} px`).toBe(1);
  }
});

// Entre 1100 et 1280 px, l'illustration, de largeur fixe, sortait de l'écran et y était coupée.
test("l'illustration de l'accueil tient dans l'écran", async ({ page }) => {
  await page.goto("/");
  const etiquette = page.getByText("Prêt à imprimer", { exact: true });
  // Le livre est un décor sans texte de remplacement : on l'atteint par l'étiquette qui le suit.
  const livre = etiquette.locator("xpath=preceding-sibling::img[1]");

  for (const largeur of [1100, 1200, 1279, 1280, 1440]) {
    await page.setViewportSize({ width: largeur, height: 900 });
    for (const element of [livre, etiquette]) {
      const droite = await element.evaluate(
        (noeud) => noeud.getBoundingClientRect().right,
      );
      expect(droite, `${largeur} px`).toBeLessThanOrEqual(largeur);
    }
  }
});
