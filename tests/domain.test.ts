import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { seed } from "../src/data/seed";
import { Repository } from "../src/data/repository";
import {
  assignLead,
  convertLead,
  qualify,
  saveLead,
} from "../src/domain/leads";
import { stageAction, transition } from "../src/domain/deals";
import {
  archive,
  completeActivity,
  saveActivity,
  saveUser,
} from "../src/domain/relationships";
import { day, dayOffset, elapsed, minor, weighted } from "../src/domain/rules";
import { measure } from "../src/domain/metrics";

const inquiry = {
  name: "New Test Prospect",
  email: "crm-test@example.com",
  source: "Email",
  service: "E-commerce",
};
const conversion = {
  createDeal: "yes",
  title: "E-commerce Website Development",
  amount: "45000",
  close: "2026-12-18",
};
const repos: Repository[] = [];
afterEach(async () => {
  for (const repo of repos.splice(0)) {
    await repo.delete();
  }
});
const repo = () => {
  const x = new Repository("test-" + crypto.randomUUID());
  repos.push(x);
  return x;
};
function prepare() {
  const d = seed();
  assignLead(d, d.users[1], "lead-0", "u3");
  qualify(d, d.users[3], "lead-0", {
    status: "Qualified",
    notes: "Confirmed requirements",
    budget: "45000",
  });
  return d;
}
describe("sales rules", () => {
  it("uses exact minor currency units", () => {
    expect(minor("45000.05")).toBe(4500005);
    for (const x of ["-5", "NaN", "2.001", "abc"])
      expect(() => minor(x)).toThrow();
  });
  it("validates contacts, warns on normalized duplicates, and never creates a deal on inquiry capture", () => {
    const d = seed(),
      agent = d.users[3];
    expect(() => saveLead(d, agent, { ...inquiry, email: "" })).toThrow(
      /contact method|email address/,
    );
    expect(() => saveLead(d, agent, { ...inquiry, email: "bad" })).toThrow(
      /valid email/,
    );
    saveLead(d, agent, { ...inquiry, phone: "0917 123 4567" });
    expect(d.deals).toHaveLength(90);
    expect(() =>
      saveLead(d, agent, {
        ...inquiry,
        email: "other@example.com",
        phone: "+63 917 123 4567",
      }),
    ).toThrow(/duplicate/);
  });
  it("scopes assignment and records the previous owner", () => {
    const d = seed();
    expect(() => assignLead(d, d.users[4], "lead-0", "u3")).toThrow();
    expect(() => assignLead(d, d.users[1], "lead-0", "u6")).toThrow();
    assignLead(d, d.users[1], "lead-0", "u3");
    expect(d.leads[0].ownerId).toBe("u3");
    expect(d.events.at(-1)).toMatchObject({
      from: "u4",
      to: "u3",
      actorId: "u1",
    });
  });
  it("converts only once and preserves source and related IDs", () => {
    const d = prepare();
    const x = convertLead(d, d.users[3], "lead-0", conversion);
    expect(convertLead(d, d.users[3], "lead-0", conversion)).toEqual(x);
    expect(d.leads[0]).toMatchObject({
      source: "Facebook",
      status: "Converted",
      ...x,
    });
    expect(d.deals[0]).toMatchObject({
      leadId: "lead-0",
      contactIds: [x.contactId],
      companyId: x.companyId,
      amount: 4500000,
    });
    expect(d.contacts).toHaveLength(86);
    expect(d.companies).toHaveLength(46);
    expect(d.deals).toHaveLength(91);
  });
  it("updates forecast on movement and separates close values from open sales", () => {
    const d = prepare();
    const u = d.users[3];
    const { dealId } = convertLead(d, u, "lead-0", conversion);
    const deal = d.deals[0];
    transition(d, u, dealId, "proposal");
    expect(weighted(d, deal)).toBe(2700000);
    transition(d, u, dealId, "negotiation");
    transition(d, u, dealId, "won", { closedOn: day(), amount: "45000" });
    expect(weighted(d, deal)).toBe(0);
    expect(measure(d, u).won.some((x) => x.id === dealId)).toBe(true);
    expect(measure(d, u).open.some((x) => x.id === dealId)).toBe(false);
    expect(() => transition(d, u, dealId, "proposal")).toThrow(/explicitly/);
    transition(d, u, dealId, "proposal", { reopen: "yes" });
    expect(deal.closedOn).toBe("");
    expect(
      d.events.some(
        (x) => x.ref.id === dealId && x.label.includes("Booked sale"),
      ),
    ).toBe(true);
  });
  it("requires an outcome date and loss reason", () => {
    const d = prepare();
    const u = d.users[3];
    const { dealId } = convertLead(d, u, "lead-0", conversion);
    expect(() =>
      transition(d, u, dealId, "lost", { closedOn: "2026-02-30" }),
    ).toThrow(/valid/);
    expect(() => transition(d, u, dealId, "lost", { closedOn: day() })).toThrow(
      /Loss reason/,
    );
    transition(d, u, dealId, "lost", { closedOn: day(), lossReason: "Price" });
    expect(
      measure(d, u).lost.some(
        (x) => x.id === dealId && x.lossReason === "Price",
      ),
    ).toBe(true);
  });
  it("migrates occupied stages and recalculates the forecast after probability updates", () => {
    const d = prepare(),
      u = d.users[0];
    const x = convertLead(d, d.users[3], "lead-0", conversion);
    expect(() => stageAction(d, u, "qualified", { action: "delete" })).toThrow(
      /migration/,
    );
    stageAction(d, u, "qualified", { action: "delete", target: "proposal" });
    expect(d.deals.every((x) => x.stageId !== "qualified")).toBe(true);
    stageAction(d, u, "proposal", { name: "Proposal sent", probability: "70" });
    expect(weighted(d, d.deals.find((a) => a.id === x.dealId)!)).toBe(3150000);
    expect(
      d.events.some((e) => e.ref.id === x.dealId && e.to === "Proposal"),
    ).toBe(true);
  });
  it("retains deal references after a company is archived", () => {
    const d = prepare();
    const u = d.users[3];
    const { companyId, dealId } = convertLead(d, u, "lead-0", conversion);
    archive(d, u, { type: "companies", id: companyId });
    expect(d.companies[0].active).toBe(false);
    expect(d.deals.find((x) => x.id === dealId)?.companyId).toBe(companyId);
  });
  it("completes an overdue activity without deleting history", () => {
    const d = prepare(),
      u = d.users[3];
    const x = saveActivity(d, u, {
      entityType: "leads",
      entityId: "lead-0",
      title: "Call Maria",
      type: "Follow-up Task",
      date: dayOffset(-1),
    });
    expect(elapsed(x)).toBe(true);
    completeActivity(d, u, x.id);
    expect(elapsed(x)).toBe(false);
    expect(x.completedAt).toBeTruthy();
    expect(d.activities.includes(x)).toBe(true);
  });
  it("excludes other teams and calculates lead conversion from one creation cohort", () => {
    const d = prepare();
    convertLead(d, d.users[3], "lead-0", conversion);
    const growth = measure(d, d.users[1]);
    const enterprise = measure(d, d.users[2]);
    expect(growth.leads.some((x) => x.id === "lead-0")).toBe(true);
    expect(enterprise.leads.some((x) => x.id === "lead-0")).toBe(false);
    const cohort = measure(d, d.users[1], {
      agent: "u3",
      from: day(),
      to: day(),
    });
    expect(cohort.conversion).toBe(
      Math.round(
        (cohort.leads.filter((x) => x.status === "Converted").length /
          cohort.leads.length) *
          1000,
      ) / 10,
    );
  });
  it("prevents deactivation with unresolved workload, and assignment to inactive users", () => {
    const d = seed(),
      admin = d.users[0];
    expect(() =>
      saveUser(
        d,
        admin,
        {
          name: "John Reyes",
          email: "john.reyes@nexa.example",
          team: "Growth",
        },
        "u3",
      ),
    ).toThrow(/Transfer/);
    d.users[3].active = false;
    expect(() => assignLead(d, d.users[1], "lead-0", "u3")).toThrow();
  });
});
describe("IndexedDB", () => {
  it("rolls back partial conversion and serializes competing conversions", async () => {
    const r = repo();
    await r.change("u1", (d, u) => assignLead(d, u, "lead-0", "u3"));
    await r.change("u3", (d, u) =>
      qualify(d, u, "lead-0", {
        status: "Qualified",
        notes: "Budget and timeline checked",
      }),
    );
    await expect(
      r.change("u3", (d, u) =>
        convertLead(d, u, "lead-0", { ...conversion, amount: "-1" }),
      ),
    ).rejects.toThrow();
    expect((await r.read()).companies).toHaveLength(45);
    expect((await r.read()).leads[0].status).toBe("Qualified");
    const results = await Promise.all([
      r.change("u3", (d, u) => convertLead(d, u, "lead-0", conversion)),
      r.change("u3", (d, u) => convertLead(d, u, "lead-0", conversion)),
    ]);
    expect(results[0]).toEqual(results[1]);
    expect((await r.read()).deals).toHaveLength(91);
  });
  it("persists across repository instances and restricts the reset to Admin", async () => {
    const key = "persist-" + crypto.randomUUID(),
      a = new Repository(key),
      b = new Repository(key);
    repos.push(a);
    await a.change("u3", (d, u) => saveLead(d, u, inquiry));
    a.close();
    expect((await b.read()).leads).toHaveLength(121);
    await expect(b.reset("u3")).rejects.toThrow(/admin/);
    await b.reset("u0");
    expect((await b.read()).leads).toHaveLength(120);
    b.close();
  });
});
