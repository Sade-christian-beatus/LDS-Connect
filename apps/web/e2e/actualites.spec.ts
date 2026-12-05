// Actualités rédigées : l'administration publie un article à la une, il apparaît en tête de
// la page Actualités (après les matchs en direct) et sur sa propre page, puis il est supprimé.
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });

test("article rédigé dans le back-office, publié puis lu par le public", async ({ page }) => {
  const stamp = Date.now().toString().slice(-6);
  const title = `Communiqué E2E ${stamp}`;

  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill("admin@lds.local");
  await page.getByLabel("Mot de passe").fill("Lds2027-demo");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.getByRole("navigation", { name: "Espace officiels" }).getByRole("link", { name: "Actualités" }).click();
  await expect(page.getByRole("heading", { name: "Actualités", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "+ Nouvel article" }).click();
  const dialog = page.getByRole("dialog", { name: "Nouvel article" });
  await dialog.getByLabel("Titre").fill(title);
  await dialog.getByLabel("Chapô").fill("La Ligue annonce le programme de la prochaine journée.");
  await dialog.getByLabel("Texte").fill("Premier paragraphe du communiqué.\n\nSecond paragraphe, avec les horaires.");
  await dialog.getByLabel("Équipe concernée").selectOption({ label: "GulmuSport" });
  await dialog.getByLabel("État").selectOption("published");
  await dialog.getByLabel(/À la une/).check();
  await dialog.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText(`« ${title} » enregistré (publié)`)).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: title });
  await expect(row.getByText("Publié")).toBeVisible();

  // Public : à la une, en tête de la page, puis l'article complet
  const visitor = await page.context().browser()!.newPage();
  await visitor.goto("/actualites");
  // En tête, juste après les matchs en direct éventuels
  const card = visitor.locator("article").filter({ has: visitor.getByRole("heading", { name: title }) });
  await expect(card).toBeVisible();
  await card.getByRole("link").first().click();
  await expect(visitor.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  await expect(visitor.getByText("Second paragraphe, avec les horaires.")).toBeVisible();
  await expect(visitor.getByRole("link", { name: /Fiche de/ })).toBeVisible();
  await visitor.close();

  // Suppression
  await row.getByRole("button", { name: `Supprimer « ${title} »` }).click();
  await page.getByRole("dialog", { name: "Supprimer l'article" }).getByRole("button", { name: "Supprimer" }).click();
  await expect(page.getByText(`« ${title} » supprimé`)).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: title })).toHaveCount(0);
});
