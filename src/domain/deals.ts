import {
  assignable,
  base,
  canSee,
  day,
  getStage,
  log,
  minor,
  owned,
  reasons,
  required,
  validDate,
} from "./rules";
import type { Data, Deal, Fields, Stage, User } from "./types";
function fields(d: Data, u: User, f: Fields, old?: Deal, leadId?: string) {
  const contactIds = [
      ...new Set((f.contactIds || "").split(",").filter(Boolean)),
    ],
    companyId = f.companyId || "";
  if (!contactIds.length && !companyId)
    throw Error("Link a contact or company.");
  const allowed = (type: "contacts" | "companies", id: string) =>
    canSee(d, u, { type, id }) || Boolean(leadId);
  if (
    companyId &&
    !d.companies.some(
      (x) =>
        x.id === companyId &&
        (x.active || old?.companyId === x.id) &&
        allowed("companies", x.id),
    )
  )
    throw Error("Choose a company you can access.");
  if (
    contactIds.some(
      (id) =>
        !d.contacts.some(
          (x) =>
            x.id === id &&
            (x.active || old?.contactIds.includes(x.id)) &&
            allowed("contacts", x.id) &&
            (!companyId || !x.companyId || x.companyId === companyId),
        ),
    )
  )
    throw Error("Choose contacts linked to this company or without a company.");
  const ownerId = u.role === "Agent" ? u.id : f.ownerId || old?.ownerId || u.id;
  if (
    ownerId !== old?.ownerId &&
    !assignable(d, u).some((x) => x.id === ownerId)
  )
    throw Error("Select an active agent.");
  return {
    title: required(f.title, "Deal title"),
    amount: minor(f.amount),
    close: validDate(f.close, "expected close date"),
    contactIds,
    companyId,
    ownerId,
  };
}
export function createDeal(d: Data, u: User, f: Fields, leadId?: string) {
  const stage =
    d.stages.find((x) => x.id === f.stageId && x.type === "open") ||
    (!f.stageId ? d.stages.find((x) => x.type === "open") : undefined);
  if (!stage) throw Error("Select an open stage.");
  const deal = {
    ...base(),
    ...fields(d, u, f, undefined, leadId),
    stageId: stage.id,
    closedOn: "",
    lossReason: "",
    outcomeNotes: "",
    leadId,
  };
  d.deals.unshift(deal);
  log(
    d,
    u,
    { type: "deals", id: deal.id },
    "stage",
    "Opportunity created",
    undefined,
    stage.name,
  );
  return deal;
}
export function editDeal(d: Data, u: User, id: string, f: Fields) {
  const x = d.deals.find((v) => v.id === id);
  if (!x || !owned(d, u, x.ownerId) || getStage(d, x.stageId)?.type !== "open")
    throw Error("Only accessible open opportunities can be edited.");
  const next = fields(d, u, f, x);
  if (next.ownerId !== x.ownerId)
    log(
      d,
      u,
      { type: "deals", id },
      "assignment",
      "Opportunity reassigned",
      x.ownerId,
      next.ownerId,
    );
  Object.assign(x, next, { updatedAt: new Date().toISOString() });
}
export function transition(
  d: Data,
  u: User,
  id: string,
  target: string,
  f: Fields = {},
) {
  const x = d.deals.find((v) => v.id === id),
    a = x && getStage(d, x.stageId),
    b = getStage(d, target);
  if (!x || !a || !b || !owned(d, u, x.ownerId))
    throw Error("You cannot move this opportunity.");
  if (a.id === b.id) return;
  if (a.type !== "open" && (b.type !== "open" || f.reopen !== "yes"))
    throw Error("Reopen the deal explicitly before moving it.");
  const closedOn =
    b.type === "open" ? "" : validDate(f.closedOn, "outcome date");
  if (closedOn && closedOn > day())
    throw Error("Outcome date cannot be in the future.");
  const lossReason =
    b.type === "lost" ? required(f.lossReason, "Loss reason") : "";
  if (lossReason && !reasons.includes(lossReason))
    throw Error("Choose a loss reason from the list.");
  const amount = b.type === "won" ? minor(f.amount) : x.amount;
  const outcomeNotes = b.type === "open" ? "" : f.outcomeNotes?.trim() || "";
  const snapshot =
    b.type === "won"
      ? "Booked sale · " + closedOn + " · PHP " + (amount / 100).toFixed(2)
      : b.type === "lost"
        ? "Lost · " + lossReason + " · " + closedOn
        : "";
  log(
    d,
    u,
    { type: "deals", id },
    "stage",
    b.type === "open"
      ? a.type === "open"
        ? "Stage changed"
        : "Deal reopened"
      : [snapshot, outcomeNotes].filter(Boolean).join(" · "),
    a.name,
    b.name,
  );
  Object.assign(x, {
    stageId: target,
    closedOn,
    lossReason,
    outcomeNotes,
    amount,
    updatedAt: new Date().toISOString(),
  });
}
export function stageAction(d: Data, u: User, id: string, f: Fields) {
  if (u.role !== "Admin" || !u.active)
    throw Error("Only the admin can configure the pipeline.");
  const open = d.stages.filter((x) => x.type === "open"),
    stage = open.find((x) => x.id === id);
  if (f.action === "delete") {
    const target = open.find((x) => x.id === f.target && x.id !== id);
    if (!stage || open.length < 2) throw Error("Keep at least one open stage.");
    const affected = d.deals.filter((x) => x.stageId === id);
    if (affected.length && !target) throw Error("Choose a migration stage.");
    if (target) affected.forEach((x) => transition(d, u, x.id, target.id));
    d.stages = d.stages.filter((x) => x.id !== id);
    return;
  }
  if (f.action === "up" || f.action === "down") {
    if (!stage) return;
    const i = open.indexOf(stage),
      j = i + (f.action === "up" ? -1 : 1);
    if (open[j]) {
      [open[i], open[j]] = [open[j], open[i]];
      d.stages = [...open, ...d.stages.filter((x) => x.type !== "open")];
    }
    return;
  }
  const name = required(f.name, "Stage name"),
    p = Number(f.probability);
  if (!/^\d+$/.test(f.probability) || p < 0 || p > 100)
    throw Error("Probability must be 0–100%.");
  if (
    d.stages.some(
      (x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase(),
    )
  )
    throw Error("A stage already uses that name.");
  if (stage) Object.assign(stage, { name, probability: p });
  else if (!id) {
    const created: Stage = {
      id: crypto.randomUUID(),
      name,
      probability: p,
      type: "open",
      color: "#6e68d9",
    };
    d.stages = [...open, created, ...d.stages.filter((x) => x.type !== "open")];
  } else throw Error("Terminal stages cannot be changed.");
}
