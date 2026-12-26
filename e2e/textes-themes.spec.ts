import { expect, type Page, test } from "@playwright/test";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import {
  allerA,
  appliquerGabarit,
  bande,
  creerLivreRaconte,
  ecrire,
} from "./parcours";

async function changerTheme(page: Page, actuel: string, nom: string) {
  await page.getByRole("button", { name: `Thème · ${actuel}` }).click();
  const choix = page.getByRole("dialog", { name: "Changer le thème" });
  await choix.getByRole("button", { name: new RegExp(`^${nom}`) }).click();
  await expect(choix).toBeHidden();
  await expect(
    page.getByRole("button", { name: `Thème · ${nom}` }),
  ).toBeVisible();
}

test("le Créateur écrit ses légendes et change le thème du livre", async ({
  page,
}) => {
  await creerLivreRaconte(page);
  const pages23 = page.getByRole("group", { name: "Pages 2 et 3" });
  const pages45 = page.getByRole("group", { name: "Pages 4 et 5" });

  // Pages 2 et 3 : trois légendes. Le texte écrit est enregistré et survit au rechargement.
  await appliquerGabarit(page, "Trio et légendes");
  await ecrire(page, "Légende 4", "Le phare au matin");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status")).toHaveText("Enregistré");
  await page.reload();
  await expect(pages23.getByText("Le phare au matin")).toBeVisible();

  // Le cadre plein refuse la suite : Carnet, Caveat 15 pt, deux lignes dans 14 mm.
  const zone = await ecrire(page, "Légende 5", "La marée monte ".repeat(12));
  await expect(page.getByText("Le cadre est plein")).toBeVisible();
  const ecrit = (await zone.textContent()) ?? "";
  expect(ecrit.length).toBeGreaterThan(10);
  expect(ecrit.length).toBeLessThan("La marée monte ".repeat(12).length);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status")).toHaveText("Enregistré");

  // Pages 4 et 5 : la page de titre. Le changement de page repasse par le loader : on l'attend.
  await allerA(page, "Pages 4 et 5");
  await appliquerGabarit(page, "Page de titre");
  await ecrire(page, "Titre 2", "Ouessant");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status")).toHaveText("Enregistré");

  // Silence masque les légendes et garde le titre de la page de titre. Rien n'est perdu.
  await changerTheme(page, "Carnet", "Silence");
  await expect(pages45.getByText("Ouessant")).toBeVisible();
  await allerA(page, "Pages 2 et 3");
  await expect(pages23.getByText("Le phare au matin")).toBeHidden();
  await expect(pages23.getByText("Masqué par le thème")).toHaveCount(3);

  await changerTheme(page, "Silence", "Classique");
  await expect(pages23.getByText("Le phare au matin")).toBeVisible();

  // Le PDF intègre les polices du thème : EB Garamond pour le titre, les légendes et les numéros.
  await page.getByRole("link", { name: "Vérifier et exporter" }).click();
  await page.getByRole("button", { name: "Exporter le PDF" }).click();
  const lien = page.getByRole("link", { name: "Télécharger : Intérieur" });
  await expect(lien).toBeVisible();
  const reponse = await page.request.get(
    (await lien.getAttribute("href")) ?? "",
  );
  expect(reponse.ok()).toBe(true);
  const document = await PDFDocument.load(await reponse.body());
  const polices = document.context
    .enumerateIndirectObjects()
    .map(([, objet]) => objet)
    .filter(
      (objet): objet is PDFDict =>
        objet instanceof PDFDict &&
        objet.get(PDFName.of("Subtype")) === PDFName.of("Type0"),
    )
    .map((police) => police.get(PDFName.of("BaseFont"))?.toString() ?? "");
  expect(polices).toHaveLength(2);
  expect(polices.every((nom) => nom.includes("EBGaramond"))).toBe(true);
});

test("le Créateur écrit le titre de sa couverture, visible sous Silence", async ({
  page,
}) => {
  await creerLivreRaconte(page);
  const couverture = page.getByRole("group", { name: "Couverture" });

  // La couverture se choisit dans la bande comme une intérieure, mais ne se déplace ni ne se supprime.
  await allerA(page, "Couverture");
  await expect(
    bande(page).getByRole("button", { name: "Supprimer" }),
  ).toHaveCount(0);
  await ecrire(page, "Titre 2", "Bretagne");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status")).toHaveText("Enregistré");
  await page.reload();
  await expect(couverture.getByText("Bretagne")).toBeVisible();

  // Silence masque les légendes, pas le titre de la couverture.
  await changerTheme(page, "Carnet", "Silence");
  await expect(couverture.getByText("Bretagne")).toBeVisible();

  // La 4e s'édite de la même façon.
  await allerA(page, "Quatrième de couverture");
  await expect(
    page.getByRole("group", { name: "Quatrième de couverture" }),
  ).toBeVisible();
});
