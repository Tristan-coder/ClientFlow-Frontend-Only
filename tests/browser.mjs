import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
const base = process.env.TEST_URL || "http://127.0.0.1:4177";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--no-sandbox"],
});
const errors = [];
await mkdir("test-results", { recursive: true });
const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(8000);
const button = (name, where = p) =>
  where.getByRole("button", { name, exact: true });
const heading = (name) =>
  p.getByRole("heading", { name, exact: true }).first().waitFor();
const go = async (path, name) => {
  await p.goto(base + "/#/" + path);
  await heading(name);
};
const field = (name, where = p) => where.locator("[name=" + name + "]");
const dialog = () => p.getByRole("dialog");
const account = async (name) => {
  await button("Switch demo account").click();
  await p.getByRole("button", { name: new RegExp(name) }).click();
  await heading("Sales overview");
};
const settle = async (text) =>
  p.getByText(text, { exact: true }).first().waitFor();
const viewDeals = async (title) => {
  await go("deals", "Deals");
  await p.getByRole("textbox", { name: "Search records" }).fill(title);
  await p.getByRole("link", { name: title, exact: true }).click();
  await heading(title);
};
async function move(stage) {
  await button("Change stage").click();
  const form = dialog();
  await field("target", form).focus();
  // Native stage selector is reachable and actionable without a pointer.
  await field("target", form).press("Home");
  if (stage === "proposal") {
    await field("target", form).press("ArrowDown");
    await field("target", form).press("ArrowDown");
  }
  assert.equal(await field("target", form).inputValue(), stage);
  await button("Confirm stage change", form).click();
  await form.waitFor({ state: "hidden" });
}
const johnBooked = async () => {
  await go("reports", "Reports & analytics");
  await p.getByLabel("Agent", { exact: true }).selectOption("u3");
  await p.getByLabel("Deal stage", { exact: true }).selectOption("won");
  const value = await p
    .locator(".report-metrics .metric")
    .filter({ hasText: "Booked sales" })
    .locator("strong")
    .innerText();
  return Number(value.replace(/[^0-9.]/g, ""));
};
try {
  await go("dashboard", "Sales overview");
  const icon = p.locator(".sidebar .logo img");
  await icon.evaluate((img) => img.decode());
  const favicon = await p.locator('link[rel="icon"]').getAttribute("href");
  assert.equal(
    await icon.evaluate((img) => img.currentSrc),
    new URL(favicon, p.url()).href,
  );
  const iconResponse = await p.request.get(new URL(favicon, p.url()).href);
  assert.match(await iconResponse.text(), /ClientFlow app icon/);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({
    path: "test-results/clientflow-dashboard.png",
    fullPage: true,
  });
  await account("Isabel Dela Cruz");
  const bookedBefore = await johnBooked();
  await go("leads/lead-0", "Maria Santos");
  await button("Assign owner").click();
  await field("ownerId", dialog()).selectOption("u3");
  await button("Assign lead", dialog()).click();
  await settle("Andrea Cruz → John Reyes");
  await account("John Reyes");
  await go("leads/lead-0", "Maria Santos");
  assert.equal(await button("Assign owner").count(), 0);
  await button("Update qualification").click();
  await field("status", dialog()).selectOption("Qualified");
  await field("notes", dialog()).fill(
    "Budget confirmed. Wants payment integration and inventory.",
  );
  await button("Save qualification", dialog()).click();
  await button("Convert lead").click();
  await field("title", dialog()).fill("E-commerce Website Development");
  await button("Confirm conversion", dialog()).click();
  await heading("E-commerce Website Development");
  const dealPath = new URL(p.url()).hash.slice(2);
  await settle("₱45,000");
  await button("Add activity").click();
  await field("title", dialog()).fill("Maria proposal follow-up");
  await field("date", dialog()).fill("2020-01-01");
  await button("Add activity", dialog()).click();
  const task = p
    .locator(".activity-list li")
    .filter({ hasText: "Maria proposal follow-up" });
  await task.getByText("Overdue", { exact: true }).waitFor();
  await task.getByRole("button", { name: "Complete", exact: true }).click();
  await task.getByText("Completed", { exact: true }).waitFor();
  await button("Add activity").click();
  await field("title", dialog()).fill("Proposal email sent");
  await field("type", dialog()).selectOption("Email Log");
  await field("notes", dialog()).fill(
    "Proposal covers payments and inventory.",
  );
  await button("Add activity", dialog()).click();
  await settle("Proposal email sent");
  await move("proposal");
  await settle("₱27,000");
  await go("pipeline", "Sales pipeline");
  await p.getByRole("searchbox").fill("E-commerce Website Development");
  await p
    .getByRole("heading", { name: "Proposal", exact: true })
    .locator("..")
    .locator("..")
    .getByRole("link", { name: "E-commerce Website Development", exact: true })
    .waitFor();
  await p.screenshot({ path: "test-results/clientflow-pipeline.png" });
  const drag = p.getByRole("button", {
    name: "Drag E-commerce Website Development",
  });
  const slot = p.locator(".kanban-col").filter({
    has: p.getByRole("heading", { name: "Negotiation", exact: true }),
  });
  const start = await drag.boundingBox(),
    end = await slot.boundingBox();
  assert(start && end);
  await p.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await p.mouse.down();
  await p.mouse.move(end.x + end.width * 0.55, end.y + 100, { steps: 18 });
  await p.mouse.up();
  await slot
    .getByRole("link", { name: "E-commerce Website Development", exact: true })
    .waitFor();
  await go(dealPath, "E-commerce Website Development");
  await settle("₱36,000");
  await button("Change stage").click();
  await field("target", dialog()).selectOption("lost");
  await field("lossReason", dialog()).waitFor();
  await button("Confirm stage change", dialog()).click();
  assert.equal(await dialog().count(), 1, "Loss reason must be required");
  await field("lossReason", dialog()).selectOption("Price");
  await button("Confirm stage change", dialog()).click();
  await settle("Loss reason: Price");
  await button("Reopen deal").click();
  await field("target", dialog()).selectOption("negotiation");
  await button("Reopen deal", dialog()).click();
  await button("Change stage").waitFor();
  await button("Change stage").click();
  await field("target", dialog()).selectOption("won");
  await settle("This records a booked sale, not a paid invoice.");
  await button("Confirm stage change", dialog()).click();
  await settle("Closed Won");
  await p.reload();
  await heading("E-commerce Website Development");
  await settle("Closed Won");
  await settle("Proposal email sent");
  await p
    .getByRole("link", { name: "Maria's Boutique", exact: true })
    .first()
    .click();
  await heading("Maria's Boutique");
  await p
    .getByRole("link", { name: "Maria Santos", exact: true })
    .and(p.locator('a[href^="#/contacts/"]'))
    .waitFor();
  await settle("Proposal email sent");
  await go("settings", "Restricted access");
  await account("Isabel Dela Cruz");
  assert.equal((await johnBooked()) - bookedBefore, 45000);
  await viewDeals("E-commerce Website Development");
  await settle("Closed Won");
  await account("Ramon Lim");
  await go(dealPath, "Deal unavailable");
  await account("Marco Villanueva");
  const smoke = {
    dashboard: "Sales overview",
    leads: "Leads",
    contacts: "Contacts",
    companies: "Companies",
    deals: "Deals",
    pipeline: "Sales pipeline",
    activities: "Activities",
    calendar: "Calendar",
    notifications: "Notifications",
    reports: "Reports & analytics",
    team: "Team management",
    history: "Activity history",
    settings: "Settings",
  };
  for (const width of [1440, 820, 390]) {
    await p.setViewportSize({ width, height: 900 });
    for (const [route, title] of Object.entries(smoke)) {
      await go(route, title);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        route + " overflows at " + width,
      );
    }
  }
  await go("dashboard", "Sales overview");
  await button("Open navigation").click();
  await p
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Calendar", exact: true })
    .click();
  await heading("Calendar");
  await go("dashboard", "Sales overview");
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({
    path: "test-results/clientflow-mobile.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    "Chromium: role handoff, Maria conversion, follow-up and logging, keyboard selector, drag, lost validation, reopen, Won, persistence, team isolation, reporting, mobile drawer, and no page overflow across 13 routes × 3 widths.",
  );
} catch (e) {
  await p
    .screenshot({ path: "test-results/failure.png", fullPage: true })
    .catch(() => {});
  throw e;
} finally {
  await browser.close();
}
