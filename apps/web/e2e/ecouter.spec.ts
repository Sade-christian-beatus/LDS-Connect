// « Écouter la page » : la lecture à voix haute suit le contenu de la page, avec les textes
// prévus pour les lecteurs d'écran. La voix de l'appareil est remplacée par un enregistreur
// (le navigateur de test n'a pas de voix).
import { expect, test, type Page } from "@playwright/test";
import { spoken as say } from "../src/lib/read-aloud";

test.use({ viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __spoken: string[]; __hold: boolean };
    w.__spoken = [];
    w.__hold = false;
    let pending: { onend?: () => void } | null = null;
    const synth = {
      getVoices: () => [{ lang: "fr-FR", name: "Voix de test", localService: true }],
      cancel: () => (pending = null),
      speak(u: { text: string; onend?: () => void }) {
        w.__spoken.push(u.text);
        pending = u;
        // Phrase « terminée » aussitôt, sauf si le test veut garder la lecture en cours
        setTimeout(() => !w.__hold && pending === u && u.onend?.(), 0);
      },
      addEventListener() {},
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth });
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = function (this: { text: string }, t: string) {
      this.text = t;
    };
  });
});

const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);

test("le classement est lu ligne par ligne, avec le nom des colonnes", async ({ page }) => {
  await page.goto("/classements");
  // Contenu chargé d'abord (sinon seul « Chargement… » est lu, fidèlement)
  await expect(page.getByRole("table").first()).toBeVisible();
  await page.getByRole("button", { name: "Écouter la page" }).click();
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(10);
  const text = (await spoken(page)).join("\n");
  expect(text).toContain("Classements");
  expect(text).toMatch(/Rang 1, place qualificative, Équipe .+, Matchs joués \d+, .*Points \d+/);
  expect(text).not.toContain("→");
  // Ni l'en-tête ni le menu ne sont lus
  expect(text).not.toContain("Navigation principale");
});

test("commandes de lecture : pause, reprise, arrêt", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => ((window as unknown as { __hold: boolean }).__hold = true));
  await page.getByRole("button", { name: "Écouter la page" }).click();
  const bar = page.getByRole("toolbar", { name: "Lecture à voix haute" });
  await expect(bar).toBeVisible();
  await expect(page.locator("[data-reading]")).toHaveCount(1);
  await bar.getByRole("button", { name: "Pause" }).click();
  await expect(bar).toContainText("En pause");
  await bar.getByRole("button", { name: "Reprendre" }).click();
  await bar.getByRole("button", { name: "Passage suivant" }).click();
  await expect(bar).toContainText("2/");
  await bar.getByRole("button", { name: "Arrêter la lecture" }).click();
  await expect(bar).toBeHidden();
  await expect(page.locator("[data-reading]")).toHaveCount(0);
});

test("la lecture s'arrête quand on change de page", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => ((window as unknown as { __hold: boolean }).__hold = true));
  await page.getByRole("button", { name: "Écouter la page" }).click();
  await expect(page.getByRole("toolbar", { name: "Lecture à voix haute" })).toBeVisible();
  // Les classements sont dans le sous-menu « Compétition »
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  await nav.getByRole("button", { name: "Compétition" }).click();
  await nav.getByRole("link", { name: /^Classements/ }).click();
  await expect(page).toHaveURL(/\/classements$/);
  await expect(page.getByRole("toolbar", { name: "Lecture à voix haute" })).toBeHidden();
});

test("écritures compactes dites en toutes lettres", () => {
  expect(say("Coup d'envoi 15:00")).toBe("Coup d'envoi 15 heures");
  expect(say("Samedi 30 janvier, 17:30")).toBe("Samedi 30 janvier, 17 heures 30");
  expect(say("45' But : A. Nikiéma")).toBe("45e minute But : A. Nikiéma");
  expect(say("90+3' Carton jaune")).toBe("90e minute plus 3 Carton jaune");
  expect(say("RSN – Vinnim")).toBe("RSN contre Vinnim");
  expect(say("Score 2–1")).toBe("Score 2 à 1");
  expect(say("Différence de buts +4, puis -3")).toBe("Différence de buts plus 4, puis moins 3");
  expect(say("7 pts, 270 min, dès 500 FCFA, 3 match(s)")).toBe("7 points, 270 minutes, dès 500 francs CFA, 3 matchs");
  // Ce qui n'est ni une heure ni un score reste tel quel
  expect(say("Saison 2026-2027, Classement Poule A — Ouagadougou, GA'I Liptako")).toBe("Saison 2026-2027, Classement Poule A — Ouagadougou, GA'I Liptako");
});

test("un match se lit en une phrase : équipes, score ou horaire", async ({ page }) => {
  await page.goto("/calendrier");
  // Contenu chargé d'abord : au moins une carte de match
  await expect(page.getByText("Chargement du calendrier…")).toHaveCount(0);
  await expect(page.locator("[data-read-aloud]").first()).toBeAttached();
  await page.getByRole("button", { name: "Écouter la page" }).click();
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(3);
  const text = (await spoken(page)).join("\n");
  // « Royal Sport du Nakambé contre Vinnim du Kadiogo, à 15 heures, journée 4. »
  // ou « Vinnim du Kadiogo 4, GulmuSport 3, match terminé. »
  expect(text).toMatch(/^.+ (contre .+, à \d+ heures?( \d+)?, journée \d+|\d+, .+ \d+, match terminé)\.$/m);
  expect(text).not.toMatch(/\d:\d\d/);
});
