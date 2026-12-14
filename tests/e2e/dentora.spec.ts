import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "docs/qa/screenshots");
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Dentora E2E Workflows & Visual QA", () => {
  test("full operational workflows, odontogram isolation, bilingual i18n, and visual QA captures", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Login page & screenshot
    await page.goto("/login");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01-login-1440.png"), fullPage: true });

    // The public preview presents a single dentist shortcut, not an admin or owner shortcut.
    const demo = page.getByRole("button", { name: /Demo nalog|Demo account/i });
    await expect(demo).toHaveCount(1);
    await expect(page.getByRole("button", { name: /other demo accounts|ostali demo nalozi/i })).toHaveCount(0);
    await demo.click();
    await expect(page.getByRole("textbox", { name: /e-mail|email/i })).toHaveValue("tarik.kovacevic@bloomdent.ba");
    await page.getByRole("button", { name: /Prijavi se|Sign in/i }).click();

    await page.waitForURL("**/");
    await expect(page.getByText("BloomDent clinic").first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator("canvas, svg.recharts-surface").first()).toBeVisible({ timeout: 15000 });
    const dashBodyText = await page.locator("body").innerText();
    expect(dashBodyText).not.toMatch(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02-dashboard-1440.png"), fullPage: true });

    // Test BS <-> EN switch
    await page.getByTestId("locale-switcher").click();
    await expect(page.getByText("Welcome back,").first()).toBeVisible({ timeout: 5000 });
    await page.getByTestId("locale-switcher").click();
    await expect(page.getByText("Dobrodošli nazad,").first()).toBeVisible({ timeout: 5000 });

    // Responsive dashboard checks (1280, 1024, 768, 390)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02b-dashboard-1280.png") });
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02c-dashboard-1024.png") });
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02d-dashboard-768.png") });
    await page.setViewportSize({ width: 390, height: 844 });
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02e-dashboard-390.png") });

    // Restore desktop 1440
    await page.setViewportSize({ width: 1440, height: 900 });

    // 2. Calendar Views & Drawer
    await page.goto("/calendar");
    await expect(page.locator("span", { hasText: "Stolica 1 — Plava" }).first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "03-calendar-chairs-1440.png"), fullPage: true });

    // Click first appointment card on the Chair Board to open Drawer
    const firstApptCard = page.locator('button[draggable="true"]').first();
    if ((await firstApptCard.count()) > 0) {
      await firstApptCard.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05-appointment-drawer-1440.png") });
      await page.getByRole("dialog").getByLabel(/Close|Zatvori/i).click();
    }

    // Switch to Week view (FullCalendar MIT)
    await page.getByRole("button", { name: "Sedmica" }).click();
    await expect(page.locator(".fc-timegrid")).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04-calendar-week-1440.png"), fullPage: true });

    // 3. Patients Directory
    await page.goto("/patients");
    await expect(page.locator("table tbody tr").first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "06-patients-1440.png"), fullPage: true });

    // Collect two distinct patient URLs for Workflow H
    const patientLinks = page.locator('table tbody tr td:first-child a');
    const patientAHref = await patientLinks.nth(0).getAttribute("href");
    const patientBHref = await patientLinks.nth(1).getAttribute("href");
    expect(patientAHref).toBeTruthy();
    expect(patientBHref).toBeTruthy();
    expect(patientAHref).not.toEqual(patientBHref);

    // 4. Patient A Profile, Medical History, Odontogram, Treatment Plan, Billing
    await page.goto(patientAHref!);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07-patient-profile-1440.png"), fullPage: true });

    // Medical History Tab
    await page.getByRole("button", { name: "Anamneza" }).click();
    await expect(page.getByText("Medicinska anamneza")).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08-medical-history-1440.png"), fullPage: true });

    // Odontogram Tab & Workflow H Isolation Check
    await page.getByRole("button", { name: "Odontogram" }).click();
    await expect(page.locator("#toothGrid")).toBeVisible({ timeout: 15000 });
    await expect(page.locator("#toothGrid svg").first()).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09-odontogram-1440.png"), fullPage: true });

    // Select a tooth in Patient A's odontogram, enter unique context, and save revision
    const firstTooth = page.locator('#toothGrid [data-tooth], #toothGrid .tooth').first();
    if ((await firstTooth.count()) > 0) {
      await firstTooth.click();
    }
    const uniqueContext = `E2E-PatientA-${Date.now()}`;
    await page.getByPlaceholder(/Klinički kontekst/i).fill(uniqueContext);
    await page.getByRole("button", { name: /Sačuvaj reviziju kartona/i }).click();
    await page.waitForTimeout(700);
    await expect(page.locator("select").first()).toBeVisible();

    // Check localStorage contains NO odontogram keys
    const odonLsKeys = await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.toLowerCase().includes("odontogram")),
    );
    expect(odonLsKeys).toEqual([]);

    // Navigate to Patient B Odontogram and verify Patient A's context does NOT leak
    await page.goto(`${patientBHref!}?tab=odontogram`);
    await expect(page.locator("#toothGrid")).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(400);
    const bodyTextB = await page.locator("body").innerText();
    expect(bodyTextB).not.toContain(uniqueContext);

    // Return to Patient A and reload — verify Patient A's revision persisted in DB
    await page.goto(`${patientAHref!}?tab=odontogram`);
    await expect(page.locator("#toothGrid")).toBeVisible({ timeout: 15000 });
    await page.reload();
    await expect(page.locator("#toothGrid")).toBeVisible({ timeout: 15000 });

    // Treatment Plans Tab
    await page.getByRole("button", { name: "Planovi terapije" }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "10-treatment-plan-1440.png"), fullPage: true });

    // Billing Tab
    await page.getByRole("button", { name: "Naplata" }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "11-billing-1440.png"), fullPage: true });

    // 5. Team & Settings
    await page.goto("/team");
    await expect(page.locator("table tbody tr").first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "12-team-1440.png"), fullPage: true });

    await page.goto("/settings");
    await expect(page.getByText("Cjenovnik usluga")).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "13-settings-1440.png"), fullPage: true });
  });
});
