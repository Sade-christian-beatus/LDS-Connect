import { expect, test } from "@playwright/test";

test("menu du téléphone, puis équipe favorite gardée sur l'appareil", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Menu" }).click();
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  await expect(nav.getByRole("heading", { name: "Compétition" })).toBeVisible();
  await nav.getByRole("link", { name: /^Mon équipe favorite/ }).click();
  await expect(page.getByRole("heading", { name: "Mon équipe favorite", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: /Nanga du Kadiogo/ }).click();
  await expect(page.getByRole("heading", { name: "Nanga du Kadiogo" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Nanga du Kadiogo" })).toBeVisible();

  // Depuis la page de l'équipe : le bouton indique qu'elle est suivie
  await page.getByRole("link", { name: "Page de l'équipe" }).click();
  await expect(page.getByRole("button", { name: /Mon équipe favorite/ })).toHaveAttribute("aria-pressed", "true");
});

test("matchs en direct et actualités", async ({ page }) => {
  await page.goto("/direct", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Matchs en direct", level: 1 })).toBeVisible();
  await page.goto("/actualites", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Actualités", level: 1 })).toBeVisible();
});
