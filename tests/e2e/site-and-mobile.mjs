import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const PORT = Number(process.env.TEST_PORT || 3457);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD || "aakriti-test-secret-2026";
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || "";

function findCachedChromium() {
  if (process.env.PLAYWRIGHT_CHROMIUM_PATH && fs.existsSync(process.env.PLAYWRIGHT_CHROMIUM_PATH)) {
    return process.env.PLAYWRIGHT_CHROMIUM_PATH;
  }
  try {
    const defaultPath = chromium.executablePath();
    if (defaultPath && fs.existsSync(defaultPath)) return defaultPath;
  } catch {
    // Fall through to cache lookup
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const pwCache = path.join(localAppData, "ms-playwright");
    if (fs.existsSync(pwCache)) {
      const dirs = fs
        .readdirSync(pwCache)
        .filter((d) => d.startsWith("chromium-"))
        .sort()
        .reverse();
      for (const dir of dirs) {
        const candidate = path.join(pwCache, dir, "chrome-win64", "chrome.exe");
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return undefined;
}

async function waitForServer(url, timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for Next.js server at ${url}`);
}

function startNextServer() {
  const nextBin = path.resolve("node_modules/next/dist/bin/next");
  const env = { ...process.env, ADMIN_PASSWORD };
  delete env.DATABASE_URL; // Always run E2E in isolated in-memory demo mode
  const proc = spawn(process.execPath, [nextBin, "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  proc.stdout.on("data", (d) => {
    logs += d.toString();
  });
  proc.stderr.on("data", (d) => {
    logs += d.toString();
  });
  return { proc, getLogs: () => logs };
}

async function saveShot(page, name, options = {}) {
  if (!SCREENSHOT_DIR) return;
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, name), ...options });
}

async function assertNoHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth,
    `${label}: horizontal overflow detected (scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth})`
  );
}

async function runDesktopFeatureTests(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  let allowExpectedHttpError = false;
  page.on("pageerror", (e) => pageErrors.push(`pageerror: ${e.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (allowExpectedHttpError && /status of 40[01]/.test(text)) return;
      consoleErrors.push(`console.error: ${text}`);
    }
  });

  console.log("1. Testing desktop landing page & 3D flippable hero cards...");
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await assertNoHorizontalOverflow(page, "Desktop /");

  const sunCard = page.getByRole("button", { name: /The Sun \(XIX\)/i });
  const moonCard = page.getByRole("button", { name: /The Moon \(XVIII\)/i });
  const starCard = page.getByRole("button", { name: /The Star \(XVII\)/i });

  assert.equal(await sunCard.getAttribute("aria-pressed"), "false");
  await sunCard.click();
  assert.equal(await sunCard.getAttribute("aria-pressed"), "true");
  await page.waitForTimeout(450);
  await saveShot(page, "desktop-hero.png");

  // Clicking Sun again returns it
  await sunCard.click();
  assert.equal(await sunCard.getAttribute("aria-pressed"), "false");

  // Clicking Moon flips Moon; clicking Star flips Star and auto-returns Moon
  await moonCard.click();
  assert.equal(await moonCard.getAttribute("aria-pressed"), "true");
  await starCard.click();
  assert.equal(await starCard.getAttribute("aria-pressed"), "true");
  assert.equal(await moonCard.getAttribute("aria-pressed"), "false");
  await starCard.click();
  assert.equal(await starCard.getAttribute("aria-pressed"), "false");

  console.log("2. Testing readings menu sync & FAQ accordions...");
  const loveBookBtn = page
    .locator(".reading-row", { hasText: "Love Tarot Reading" })
    .getByRole("button", { name: "Book this reading" });
  await loveBookBtn.click();
  await page.waitForTimeout(400);

  const loveChip = page
    .getByRole("group", { name: "Reading" })
    .getByRole("button", { name: /Love Tarot Reading/i });
  assert.equal(await loveChip.getAttribute("aria-pressed"), "true");
  assert.match(
    await page.locator('button[type="submit"]').textContent(),
    /Book Love Tarot Reading · ₹149/
  );

  // FAQ accordion behavior
  const faq0 = page.getByRole("button", { name: /How does a video-call reading work\?/i });
  const faq1 = page.getByRole("button", { name: /What should I prepare\?/i });
  assert.equal(await faq0.getAttribute("aria-expanded"), "true");
  assert.equal(await faq1.getAttribute("aria-expanded"), "false");
  await faq1.click();
  assert.equal(await faq1.getAttribute("aria-expanded"), "true");
  assert.equal(await faq0.getAttribute("aria-expanded"), "false");

  console.log("3. Testing API validation, IST past-slot cutoff & numerology DOB check...");
  const todayDates = await page.getByRole("group", { name: "Date" }).locator("button").all();
  assert.equal(todayDates.length, 14);
  const tomorrowBtn = todayDates[1];
  const tomorrowAria = await tomorrowBtn.getAttribute("aria-label");
  assert.ok(tomorrowAria);

  // Check API invalid date & IST availability shape
  const badAvail = await page.request.get(`${BASE_URL}/api/availability?date=1999-01-01`);
  assert.equal(badAvail.status(), 400);

  const todayAvailRes = await page.request.get(
    `${BASE_URL}/api/availability?date=${new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date())}`
  );
  assert.equal(todayAvailRes.status(), 200);
  const todayAvailData = await todayAvailRes.json();
  const firstPastSlot = todayAvailData.slots.find((s) => s.reason === "past");
  if (firstPastSlot) {
    const todayChip = page
      .getByRole("group", { name: "Time slot" })
      .getByRole("button", { name: new RegExp(firstPastSlot.label) });
    assert.equal(await todayChip.isDisabled(), true);

    const pastPost = await page.request.post(`${BASE_URL}/api/bookings`, {
      data: {
        readingId: "yes-no",
        date: todayAvailData.date,
        slotTime: firstPastSlot.time,
        name: "Test User",
        contact: "+91 9876543210",
        dob: "",
        question: "Test past slot rejection?",
      },
    });
    assert.equal(pastPost.status(), 400);
  }

  assert.equal(await page.locator("#bk-platform").count(), 0);
  assert.equal(await page.locator(".reading-needs").count(), 0);

  // Switch to tomorrow & test Numerology missing DOB validation
  await tomorrowBtn.click();
  await page.waitForTimeout(250);
  await page
    .getByRole("group", { name: "Reading" })
    .getByRole("button", { name: /Basic Numerology Reading/i })
    .click();
  await page.getByRole("group", { name: "Time slot" }).getByRole("button", { name: "3:00 PM" }).click();
  await page.locator("#bk-name").fill("Aarav Mehta");
  await page.locator("#bk-contact").fill("+91 9876543210");
  await page.locator("#bk-question").fill("What is my life path focus this year?");
  allowExpectedHttpError = true;
  await page.locator('button[type="submit"]').click();

  await page.locator(".form-error").waitFor({ state: "visible" });
  allowExpectedHttpError = false;
  assert.match(await page.locator(".form-error").textContent(), /Numerology needs your date of birth/i);

  console.log("4. Submitting a valid booking & testing copy DM button + conflict guard...");
  await page
    .getByRole("group", { name: "Reading" })
    .getByRole("button", { name: /Love Tarot Reading/i })
    .click();
  await page.locator("#bk-dob").fill("1998-05-14");
  await saveShot(page, "desktop-booking.png");
  await page.locator('button[type="submit"]').click();

  await page.locator(".confirmation").waitFor({ state: "visible" });
  const refText = (await page.locator(".confirmation .ref").textContent())?.trim() ?? "";
  assert.match(refText, /^TBA-[A-Z0-9]{5}$/);
  assert.match(await page.locator(".confirmation h3").textContent(), /Your slot is held, Aarav\./);

  await page.getByRole("button", { name: /Copy reference & DM message/i }).click();
  await page.locator(".copy-toast").waitFor({ state: "visible" });
  const copiedText = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copiedText, new RegExp(refText));
  assert.match(copiedText, /Love Tarot Reading/);

  // Book another reading without a question (verify question is optional)
  await page.getByRole("button", { name: /Book another reading/i }).click();
  await page.getByRole("group", { name: "Date" }).locator("button").nth(1).click();
  await page.waitForTimeout(250);
  const threePmChip = page
    .getByRole("group", { name: "Time slot" })
    .getByRole("button", { name: /3:00 PM/i });
  assert.equal(await threePmChip.isDisabled(), true);

  await page.getByRole("group", { name: "Time slot" }).getByRole("button", { name: "4:30 PM" }).click();
  await page.locator("#bk-question").fill("");
  await page.locator('button[type="submit"]').click();
  await page.locator(".confirmation").waitFor({ state: "visible" });
  const secondRefText = (await page.locator(".confirmation .ref").textContent())?.trim() ?? "";
  assert.match(secondRefText, /^TBA-[A-Z0-9]{5}$/);

  await page.getByRole("button", { name: /Book another reading/i }).click();
  await page.getByRole("group", { name: "Date" }).locator("button").nth(1).click();
  await page.waitForTimeout(250);

  // Verify API returns 409 Conflict for duplicate slot
  const tomorrowIso = todayAvailData.slots ? await (async () => {
    const istToday = todayAvailData.date;
    const d = new Date(`${istToday}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  })() : "";
  const conflictRes = await page.request.post(`${BASE_URL}/api/bookings`, {
    data: {
      readingId: "yes-no",
      date: tomorrowIso,
      slotTime: "15:00",
      name: "Duplicate Caller",
      contact: "dup@example.com",
      dob: "",
      question: "Testing 409 guard",
    },
  });
  assert.equal(conflictRes.status(), 409);

  console.log("5. Testing /admin auth, booking table, mobile admin cards & cancellation...");
  const unauthAdmin = await page.request.get(`${BASE_URL}/api/admin/bookings`);
  assert.equal(unauthAdmin.status(), 401);

  await page.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
  await assertNoHorizontalOverflow(page, "Desktop /admin login");

  await page.locator("#admin-password").fill("wrong-password");
  allowExpectedHttpError = true;
  await page.getByRole("button", { name: "See bookings" }).click();
  await page.locator(".form-error").waitFor({ state: "visible" });
  allowExpectedHttpError = false;

  await page.locator("#admin-password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "See bookings" }).click();
  await page.locator(".admin-desktop-table").waitFor({ state: "visible" });
  const tableText = await page.locator(".admin-desktop-table").textContent();
  assert.match(tableText, new RegExp(refText));
  assert.match(tableText, new RegExp(secondRefText));
  assert.match(tableText, /Not provided/);
  assert.equal(await page.locator(".admin-mobile-cards").isVisible(), false);

  // Reload to confirm sessionStorage persistence
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".admin-desktop-table").waitFor({ state: "visible" });

  // Test mobile card view on /admin at 390px before cancelling
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  await assertNoHorizontalOverflow(page, "Mobile 390 /admin");
  assert.equal(await page.locator(".admin-mobile-cards").isVisible(), true);
  assert.equal(await page.locator(".admin-desktop-table").isVisible(), false);
  await saveShot(page, "mobile-390-admin.png", { fullPage: true });

  // Test 320px /admin too
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(100);
  await assertNoHorizontalOverflow(page, "Mobile 320 /admin");

  // Cancel via inline two-tap confirmation on mobile card
  const mobileCard = page.locator(".admin-booking-card", { hasText: refText });
  await mobileCard.getByRole("button", { name: "Cancel booking" }).click();
  await mobileCard.getByRole("button", { name: "Keep" }).click();
  assert.equal(await mobileCard.getByRole("button", { name: "Cancel booking" }).isVisible(), true);

  await mobileCard.getByRole("button", { name: "Cancel booking" }).click();
  await mobileCard.getByRole("button", { name: "Confirm cancel" }).click();
  await mobileCard.waitFor({ state: "detached" });

  // Lock/sign out
  await page.getByRole("button", { name: "Lock" }).click();
  await page.locator("#admin-password").waitFor({ state: "visible" });

  // Verify cancelled slot is free again on /
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByRole("group", { name: "Date" }).locator("button").nth(1).click();
  await page.waitForTimeout(250);
  assert.equal(
    await page.getByRole("group", { name: "Time slot" }).getByRole("button", { name: "3:00 PM" }).isDisabled(),
    false
  );

  assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join("; ")}`);
  assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join("; ")}`);
  await context.close();
}

async function runResponsiveMobileAudit(browser) {
  const viewports = [
    { name: "mobile-320", width: 320, height: 568, mobile: true },
    { name: "mobile-360", width: 360, height: 800, mobile: true },
    { name: "mobile-375", width: 375, height: 667, mobile: true },
    { name: "mobile-390", width: 390, height: 844, mobile: true },
    { name: "mobile-414", width: 414, height: 896, mobile: true },
    { name: "tablet-768", width: 768, height: 1024, mobile: true },
    { name: "desktop-1280", width: 1280, height: 800, mobile: false },
  ];

  for (const vp of viewports) {
    console.log(`6. Responsive audit at ${vp.name} (${vp.width}x${vp.height})...`);
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      hasTouch: vp.mobile,
      isMobile: vp.width < 768,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await assertNoHorizontalOverflow(page, `${vp.name} initial`);

    // Check that all 3 hero cards stay within viewport bounds (no horizontal clipping/overflow)
    const cardBounds = await page.evaluate(() => {
      const vw = window.innerWidth;
      return Array.from(document.querySelectorAll(".tarot-card-btn")).map((el) => {
        const rect = el.getBoundingClientRect();
        return { left: rect.left, right: rect.right, vw };
      });
    });
    for (const box of cardBounds) {
      assert.ok(
        box.left >= -2 && box.right <= box.vw + 2,
        `${vp.name}: Hero card extends outside viewport (left=${box.left}, right=${box.right}, vw=${box.vw})`
      );
    }

    // Touch-target audit: visible interactive buttons & chips >= 42px height
    const smallTargets = await page.evaluate(() => {
      const issues = [];
      for (const el of document.querySelectorAll("button, a.btn")) {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (rect.height < 42) {
          issues.push(`${el.tagName}:${el.textContent?.trim().slice(0, 24)}=${Math.round(rect.height)}px`);
        }
      }
      return issues;
    });
    assert.deepEqual(smallTargets, [], `${vp.name} has undersized touch targets: ${smallTargets.join(", ")}`);

    if (vp.width <= 820) {
      // Mobile nav drawer + sticky bar + date rail scrollability
      assert.equal(await page.locator(".menu-toggle").isVisible(), true);
      assert.equal(await page.locator(".header-nav").isVisible(), false);

      // Flip a card on narrow mobile & confirm no overflow
      await page.getByRole("button", { name: /The Moon \(XVIII\)/i }).click();
      await page.waitForTimeout(450);
      await assertNoHorizontalOverflow(page, `${vp.name} card-flipped`);

      if (vp.name === "mobile-390") {
        await saveShot(page, "mobile-390-hero.png");
      }
      if (vp.name === "mobile-320") {
        await saveShot(page, "mobile-320-hero.png");
      }

      // Open mobile drawer
      await page.locator(".menu-toggle").first().click();
      await page.locator("#mobile-nav-drawer").waitFor({ state: "visible" });
      await assertNoHorizontalOverflow(page, `${vp.name} drawer-open`);
      if (vp.name === "mobile-390") {
        await saveShot(page, "mobile-390-drawer.png");
      }
      await page.locator("#mobile-nav-drawer").getByRole("link", { name: /Readings & prices/i }).click();
      await page.locator("#mobile-nav-drawer").waitFor({ state: "detached" });

      // Scroll to middle of #readings -> hero is off-screen above and #book is below the fold, so sticky bar appears
      await page.locator("#readings .reading-row").nth(3).scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      assert.equal(await page.locator(".mobile-book-bar").getAttribute("data-visible"), "true");

      // Scroll to #book -> sticky bar should hide so it never covers submit CTA
      await page.locator("#book").scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      assert.equal(await page.locator(".mobile-book-bar").getAttribute("data-visible"), "false");

      if (vp.name === "mobile-390") {
        await saveShot(page, "mobile-390-booking.png");
      }
    }

    assert.deepEqual(errors, [], `${vp.name} pageerror: ${errors.join("; ")}`);
    await context.close();
  }
}

async function main() {
  const { proc, getLogs } = startNextServer();
  let browser;
  try {
    await waitForServer(BASE_URL);
    const executablePath = findCachedChromium();
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
    });
    await runDesktopFeatureTests(browser);
    await runResponsiveMobileAudit(browser);
    console.log("ALL E2E AND MOBILE VIEWPORT CHECKS PASSED!");
  } catch (err) {
    console.error("E2E FAILURE:", err);
    console.error("Server logs:\n", getLogs());
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    proc.kill();
  }
}

main();
