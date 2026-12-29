import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const PORT = Number(process.env.TEST_PORT || 3458);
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
  delete env.DATABASE_URL;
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

async function assertNoSecretsExposed(page, label) {
  const leaks = await page.evaluate((secretPw) => {
    const found = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k) || "";
      if (v.includes(secretPw) || /chatToken|tba-admin-password/i.test(`${k}:${v}`)) {
        found.push(`localStorage:${k}`);
      }
    }
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      const v = sessionStorage.getItem(k) || "";
      if (v.includes(secretPw) || /chatToken|tba-admin-password/i.test(`${k}:${v}`)) {
        found.push(`sessionStorage:${k}`);
      }
    }
    if (document.cookie.includes("tba_admin_session") || document.cookie.includes("tba_chat_session")) {
      found.push("HttpOnly cookie leaked into document.cookie");
    }
    if (window.location.href.includes(secretPw) || window.location.search.includes("t=")) {
      found.push("Secret/token present in URL");
    }
    return found;
  }, ADMIN_PASSWORD);
  assert.deepEqual(leaks, [], `${label} leaked secrets: ${leaks.join(", ")}`);
}

async function runDesktopFeatureTests(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  const suspiciousLogs = [];
  const seenAdminPasswordHeaders = [];
  let allowExpectedHttpError = false;

  page.on("pageerror", (e) => pageErrors.push(`pageerror: ${e.message}`));
  page.on("console", (msg) => {
    const text = msg.text();
    if (text.includes(ADMIN_PASSWORD)) {
      suspiciousLogs.push(`Console leaked ADMIN_PASSWORD: ${text}`);
    }
    if (msg.type() === "error") {
      if (allowExpectedHttpError && /status of 40[014]/.test(text)) return;
      consoleErrors.push(`console.error: ${text}`);
    }
  });
  page.on("request", (req) => {
    if (req.headers()["x-admin-password"]) {
      seenAdminPasswordHeaders.push(`${req.method()} ${req.url()}`);
    }
  });

  console.log("1. Checking OG image, chat-only copy, testimonials & 3D cards...");
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await assertNoHorizontalOverflow(page, "Desktop /");

  // Verify OG image meta & endpoint
  const ogImgHref = await page.locator('meta[property="og:image"]').getAttribute("content");
  assert.ok(ogImgHref && ogImgHref.includes("/opengraph-image.png"), `Expected og:image, got ${ogImgHref}`);
  const ogRes = await page.request.get(`${BASE_URL}/opengraph-image.png`);
  assert.equal(ogRes.status(), 200);
  assert.match(ogRes.headers()["content-type"] ?? "", /image\/png/);

  // Verify zero video-call / phone / reading-needs / platform remnants
  const bodyText = await page.locator("body").innerText();
  assert.equal(/video call/i.test(bodyText), false, "Unexpected 'video call' wording found");
  assert.equal(await page.locator("#bk-platform").count(), 0);
  assert.equal(await page.locator("#bk-contact").count(), 0);
  assert.equal(await page.locator(".reading-needs").count(), 0);
  assert.equal(await page.locator(".testimonial-card").count(), 4);

  // 3D cards
  const sunCard = page.getByRole("button", { name: /The Sun \(XIX\)/i });
  await sunCard.click();
  assert.equal(await sunCard.getAttribute("aria-pressed"), "true");
  await sunCard.click();
  assert.equal(await sunCard.getAttribute("aria-pressed"), "false");

  console.log("2. Testing readings menu sync, FAQ accordions & selected chip hover contrast...");
  const loveBookBtn = page
    .locator(".reading-row", { hasText: "Love Tarot Reading" })
    .getByRole("button", { name: "Book this reading" });
  await loveBookBtn.click();
  await page.waitForTimeout(350);

  const loveChip = page
    .getByRole("group", { name: "Reading" })
    .getByRole("button", { name: /Love Tarot Reading/i });
  assert.equal(await loveChip.getAttribute("aria-pressed"), "true");

  // Hover over selected reading chip -> verify text stays dark on gold background (contrast fix)
  await loveChip.hover();
  await page.waitForTimeout(200);
  const loveStyles = await loveChip.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundImage || s.backgroundColor, color: s.color };
  });
  assert.equal(loveStyles.color, "rgb(22, 9, 28)");
  assert.match(loveStyles.bg, /244,\s*210,\s*132|223,\s*175,\s*86/);

  // FAQ accordion
  const faq0 = page.getByRole("button", { name: /How does a live chat reading work\?/i });
  const faq1 = page.getByRole("button", { name: /What should I prepare\?/i });
  assert.equal(await faq0.getAttribute("aria-expanded"), "true");
  await faq1.click();
  assert.equal(await faq1.getAttribute("aria-expanded"), "true");
  assert.equal(await faq0.getAttribute("aria-expanded"), "false");

  console.log("3. Testing Instagram handle booking, selected slot hover contrast & 1-tap DM...");
  const tomorrowBtn = page.getByRole("group", { name: "Date" }).locator("button").nth(1);
  await tomorrowBtn.click();
  await tomorrowBtn.hover();
  await page.waitForTimeout(200);
  const dateStyles = await tomorrowBtn.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundImage || s.backgroundColor, color: s.color };
  });
  assert.equal(dateStyles.color, "rgb(22, 9, 28)");
  assert.match(dateStyles.bg, /244,\s*210,\s*132|223,\s*175,\s*86/);

  const threePmChip = page.getByRole("group", { name: "Time slot" }).getByRole("button", { name: "3:00 PM" });
  await threePmChip.click();
  await threePmChip.hover();
  await page.waitForTimeout(200);
  const slotStyles = await threePmChip.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundImage || s.backgroundColor, color: s.color };
  });
  assert.equal(slotStyles.color, "rgb(22, 9, 28)");
  assert.match(slotStyles.bg, /244,\s*210,\s*132|223,\s*175,\s*86/);

  // Test Numerology missing DOB error
  await page
    .getByRole("group", { name: "Reading" })
    .getByRole("button", { name: /Basic Numerology Reading/i })
    .click();
  await page.locator("#bk-name").fill("Aarav Mehta");
  await page.locator("#bk-instagram").fill("https://www.instagram.com/Ananya.Tarot/");
  allowExpectedHttpError = true;
  await page.locator('button[type="submit"]').click();
  await page.locator(".form-error").waitFor({ state: "visible" });
  allowExpectedHttpError = false;
  assert.match(await page.locator(".form-error").textContent(), /Numerology needs your date of birth/i);

  // Switch back to Love Tarot & submit with optional blank question
  await loveChip.click();
  await page.locator("#bk-dob").fill("1998-05-14");
  await page.locator("#bk-question").fill("");
  await saveShot(page, "desktop-booking.png");
  await page.locator('button[type="submit"]').click();

  await page.locator(".confirmation").waitFor({ state: "visible" });
  const refText = (await page.locator(".confirmation .ref").textContent())?.trim() ?? "";
  assert.match(refText, /^TBA-[A-Z0-9]{5}$/);
  assert.match(await page.locator(".confirmation h3").textContent(), /Your slot is held, Aarav\./);

  // Verify 1-tap IG DM button points to ig.me/m/tarotby_aakriti and copies summary cleanly
  const dmBtn = page.getByRole("link", { name: /Copy message & DM on Instagram/i });
  assert.equal(await dmBtn.getAttribute("href"), "https://ig.me/m/tarotby_aakriti");
  await page.getByRole("button", { name: "Copy message again" }).click();
  await page.locator(".copy-toast").waitFor({ state: "visible" });
  const copiedText = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copiedText, new RegExp(refText));
  assert.match(copiedText, /@ananya\.tarot/);
  assert.equal(copiedText.includes("t="), false, "Clipboard DM must not contain any token");
  await assertNoSecretsExposed(page, "After booking confirmation");

  console.log("4. Testing private on-site chat room + cookie auth...");
  await page.getByRole("link", { name: /Open private reading chat/i }).click();
  await page.waitForURL(`**/chat/${refText}`);
  await page.locator(".chat-thread").waitFor({ state: "visible" });
  assert.equal(page.url().includes("?t="), false, "Chat URL must not contain token query param");
  await assertNoSecretsExposed(page, "Client chat room");

  await page.getByLabel("Message to Aakriti").fill("Hi Aakriti, looking forward to this!");
  await page.getByRole("button", { name: "Send" }).click();
  await page.locator(".chat-bubble.client", { hasText: "Hi Aakriti, looking forward to this!" }).waitFor({
    state: "visible",
  });
  await saveShot(page, "desktop-client-chat.png");

  console.log("5. Testing /admin HttpOnly auth, clickable IG handle, admin chat reply & cancellation...");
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

  // Verify zero password leaks in headers, storage, DOM, or cookies
  assert.deepEqual(seenAdminPasswordHeaders, [], "x-admin-password header must never be sent");
  await assertNoSecretsExposed(page, "Authenticated /admin");

  const tableText = await page.locator(".admin-desktop-table").textContent();
  assert.match(tableText, new RegExp(refText));
  assert.match(tableText, /@ananya\.tarot/);
  assert.match(tableText, /Not provided/);

  const igLink = page.locator(".admin-desktop-table a.ig-handle-link", { hasText: "@ananya.tarot" });
  assert.equal(await igLink.getAttribute("href"), "https://www.instagram.com/ananya.tarot/");

  // Open admin chat drawer & reply
  const bookingRow = page.locator(".admin-desktop-table tr", { hasText: refText });
  await bookingRow.getByRole("button", { name: /Chat \(New\)/i }).click();
  await page.locator(".admin-chat-drawer").waitFor({ state: "visible" });
  await page.locator(".admin-chat-drawer", { hasText: "Hi Aakriti, looking forward to this!" }).waitFor({
    state: "visible",
  });
  await page.getByLabel("Reply to client").fill("Welcome! Pulling your cards now ✨");
  await page.locator(".admin-chat-drawer").getByRole("button", { name: "Send" }).click();
  await page.locator(".admin-chat-drawer", { hasText: "Welcome! Pulling your cards now ✨" }).waitFor({
    state: "visible",
  });
  await page.getByRole("button", { name: "Close chat drawer" }).click();

  // Verify returning client in a fresh incognito context (zero cookies!) can recover via Reference + @handle
  const freshContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const freshPage = await freshContext.newPage();
  freshPage.on("pageerror", (e) => pageErrors.push(`freshPage pageerror: ${e.message}`));
  await freshPage.goto(`${BASE_URL}/chat/${refText}`, { waitUntil: "load" });
  await freshPage.locator("#verify-ig").waitFor({ state: "visible" });
  await freshPage.locator("#verify-ig").fill("@ananya.tarot");
  await freshPage.getByRole("button", { name: "Unlock reading chat" }).click();
  await freshPage.locator(".chat-bubble.aakriti", { hasText: "Welcome! Pulling your cards now ✨" }).waitFor({
    state: "visible",
  });
  await saveShot(freshPage, "mobile-390-chat.png");
  await assertNoHorizontalOverflow(freshPage, "Mobile 390 /chat/[ref]");
  await assertNoSecretsExposed(freshPage, "Fresh mobile client chat");

  // Also test /chat lookup page directly
  await freshPage.goto(`${BASE_URL}/chat`, { waitUntil: "load" });
  await freshPage.locator("#chat-ref").waitFor({ state: "visible" });
  await assertNoHorizontalOverflow(freshPage, "Mobile 390 /chat");
  await freshPage.locator("#chat-ref").fill(refText);
  await freshPage.locator("#chat-ig").fill("@ananya.tarot");
  await freshPage.getByRole("button", { name: "Open private chat" }).click();
  await freshPage.waitForURL(`**/chat/${refText}`);
  await freshPage.locator(".chat-thread").waitFor({ state: "visible" });
  await freshContext.close();

  // Test mobile card view on /admin at 390px and cancel
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  await assertNoHorizontalOverflow(page, "Mobile 390 /admin");
  assert.equal(await page.locator(".admin-mobile-cards").isVisible(), true);
  await saveShot(page, "mobile-390-admin.png", { fullPage: true });

  const mobileCard = page.locator(".admin-booking-card", { hasText: refText });
  await mobileCard.getByRole("button", { name: "Cancel booking" }).click();
  await mobileCard.getByRole("button", { name: "Confirm cancel" }).click();
  await mobileCard.waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Lock" }).click();
  await page.locator("#admin-password").waitFor({ state: "visible" });
  const afterLogout = await page.request.get(`${BASE_URL}/api/admin/bookings`);
  assert.equal(afterLogout.status(), 401);

  assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join("; ")}`);
  assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join("; ")}`);
  assert.deepEqual(suspiciousLogs, [], `Secret leaks: ${suspiciousLogs.join("; ")}`);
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
    assert.equal(await page.locator(".testimonial-card").count(), 4);

    if (vp.name === "desktop-1280") {
      await page.locator("#testimonials").scrollIntoViewIfNeeded();
      await saveShot(page, "desktop-testimonials.png");
    }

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
      assert.equal(await page.locator(".menu-toggle").isVisible(), true);
      assert.equal(await page.locator(".header-nav").isVisible(), false);

      await page.getByRole("button", { name: /The Moon \(XVIII\)/i }).click();
      await page.waitForTimeout(450);
      await assertNoHorizontalOverflow(page, `${vp.name} card-flipped`);

      await page.locator(".menu-toggle").first().click();
      await page.locator("#mobile-nav-drawer").waitFor({ state: "visible" });
      await assertNoHorizontalOverflow(page, `${vp.name} drawer-open`);
      await page.locator("#mobile-nav-drawer").getByRole("link", { name: /Readings & prices/i }).click();
      await page.locator("#mobile-nav-drawer").waitFor({ state: "detached" });

      await page.locator("#readings .reading-row").nth(3).scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      assert.equal(await page.locator(".mobile-book-bar").getAttribute("data-visible"), "true");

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
    console.log("ALL E2E, SECURITY, CHAT, AND MOBILE VIEWPORT CHECKS PASSED!");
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
