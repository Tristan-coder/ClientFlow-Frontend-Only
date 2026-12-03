import {
  assignable,
  base,
  canSee,
  contactInfo,
  findDuplicates,
  leadStatuses,
  log,
  matches,
  minor,
  owned,
  required,
  services,
  sources,
} from "./rules";
import { createDeal } from "./deals";
import type {
  Company,
  Contact,
  Data,
  Fields,
  Lead,
  LeadStatus,
  User,
} from "./types";
export function saveLead(d: Data, u: User, f: Fields, id?: string) {
  const old = d.leads.find((x) => x.id === id);
  if (id && (!old || !owned(d, u, old.ownerId) || old.status === "Converted"))
    throw Error("This inquiry cannot be edited.");
  const info = contactInfo(f),
    name = required(f.name, "Full name");
  if (findDuplicates(d, info, id).length && !f.allowDuplicate)
    throw Error(
      "Possible duplicate email or phone. Review the match or explicitly allow a separate inquiry.",
    );
  const previous = old?.ownerId;
  let owner = previous || u.id;
  if (u.role !== "Agent" && f.ownerId && f.ownerId !== owner) {
    if (!assignable(d, u).some((x) => x.id === f.ownerId))
      throw Error("Select an active agent in your scope.");
    owner = f.ownerId;
  }
  if (
    !old &&
    u.role !== "Agent" &&
    !assignable(d, u).some((x) => x.id === owner)
  )
    throw Error("Assign the inquiry to an active agent.");
  if (!sources.includes(f.source) || !services.includes(f.service))
    throw Error("Select a source and service.");
  const next: Lead = {
    ...(old || base()),
    ...info,
    name,
    company: f.company?.trim() || "",
    source: f.source,
    service: f.service,
    ownerId: owner,
    status: old?.status || "New",
    notes: f.notes?.trim() || "",
    budget: f.budget ? minor(f.budget) : 0,
    timeline: f.timeline?.trim() || "",
    reason: old?.reason || "",
    updatedAt: new Date().toISOString(),
  };
  if (old) Object.assign(old, next);
  else d.leads.unshift(next);
  const ref = { type: "leads" as const, id: next.id };
  if (!old) log(d, u, ref, "lead", "Inquiry registered", undefined, owner);
  else if (previous && previous !== owner)
    log(d, u, ref, "assignment", "Lead reassigned", previous, owner);
  return next;
}
export function assignLead(d: Data, u: User, id: string, owner: string) {
  const lead = d.leads.find((x) => x.id === id);
  if (
    !lead ||
    u.role === "Agent" ||
    !owned(d, u, lead.ownerId) ||
    lead.status === "Converted" ||
    !assignable(d, u).some((x) => x.id === owner)
  )
    throw Error("This reassignment is not allowed.");
  if (lead.ownerId !== owner) {
    log(
      d,
      u,
      { type: "leads", id },
      "assignment",
      "Lead reassigned",
      lead.ownerId,
      owner,
    );
    lead.ownerId = owner;
    lead.updatedAt = new Date().toISOString();
  }
}
export function qualify(d: Data, u: User, id: string, f: Fields) {
  const x = d.leads.find((l) => l.id === id),
    status = f.status as LeadStatus;
  if (
    !x ||
    !owned(d, u, x.ownerId) ||
    x.status === "Converted" ||
    status === "Converted" ||
    !leadStatuses.includes(status)
  )
    throw Error("This status change is not allowed.");
  const notes =
    status === "Qualified"
      ? required(f.notes, "Qualification notes")
      : f.notes?.trim() || "";
  const reason = status === "Unqualified" ? required(f.reason, "Reason") : "";
  const budget = f.budget ? minor(f.budget) : 0;
  if (x.status !== status)
    log(
      d,
      u,
      { type: "leads", id },
      "status",
      "Lead status changed",
      x.status,
      status,
    );
  Object.assign(x, {
    status,
    notes,
    reason,
    budget,
    timeline: f.timeline?.trim() || "",
    updatedAt: new Date().toISOString(),
  });
}
export function convertLead(d: Data, u: User, id: string, f: Fields) {
  const x = d.leads.find((l) => l.id === id);
  if (!x || !owned(d, u, x.ownerId))
    throw Error("You cannot convert this inquiry.");
  if (x.status === "Converted")
    return {
      contactId: x.contactId!,
      companyId: x.companyId || "",
      dealId: x.dealId || "",
    };
  if (x.status !== "Qualified") throw Error("Qualify the lead first.");
  const owner = d.users.find((a) => a.id === x.ownerId && a.active);
  if (!owner) throw Error("Assign this lead to an active agent first.");
  let contact = f.contactId
    ? d.contacts.find(
        (c) =>
          c.id === f.contactId &&
          c.active &&
          canSee(d, u, { type: "contacts", id: c.id }),
      )
    : undefined;
  if (f.contactId && !contact) throw Error("Choose a valid contact.");
  if (!contact) {
    const hits = d.contacts.filter((c) => c.active && matches(c, x));
    if (hits.length > 1)
      throw Error(
        "Several contacts match this inquiry. Choose one existing contact.",
      );
    contact = hits[0];
  }
  let company: Company | undefined;
  if (f.companyId) {
    company = d.companies.find(
      (c) =>
        c.id === f.companyId &&
        c.active &&
        canSee(d, u, { type: "companies", id: c.id }),
    );
    if (!company) throw Error("Choose an active company.");
  }
  if (!company && contact?.companyId)
    company = d.companies.find((c) => c.id === contact?.companyId && c.active);
  if (!company && (f.companyName || x.company).trim()) {
    const name = (f.companyName || x.company).trim();
    const hits = d.companies.filter(
      (c) => c.active && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (hits.length)
      throw Error("That company already exists. Select it explicitly.");
    company = {
      ...base(),
      name,
      ownerId: x.ownerId,
      active: true,
      industry: "",
      website: "",
      address: "",
    };
    d.companies.unshift(company);
  }
  if (
    contact &&
    company &&
    contact.companyId &&
    contact.companyId !== company.id
  )
    throw Error("This contact already belongs to another company.");
  if (!contact) {
    contact = {
      ...base(),
      name: x.name,
      email: x.email,
      phone: x.phone,
      ownerId: x.ownerId,
      companyId: company?.id || "",
      active: true,
    } satisfies Contact;
    d.contacts.unshift(contact);
  } else if (company && !contact.companyId) {
    contact.companyId = company.id;
    contact.updatedAt = new Date().toISOString();
  }
  const deal = f.createDeal
    ? createDeal(
        d,
        u,
        {
          title: f.title,
          amount: f.amount,
          close: f.close,
          companyId: company?.id || "",
          contactIds: contact.id,
          ownerId: x.ownerId,
        },
        x.id,
      )
    : undefined;
  Object.assign(x, {
    status: "Converted",
    contactId: contact.id,
    companyId: company?.id || "",
    dealId: deal?.id || "",
    updatedAt: new Date().toISOString(),
  });
  log(
    d,
    u,
    { type: "leads", id },
    "conversion",
    "Lead converted from " + x.source,
    "Qualified",
    "Converted",
  );
  return {
    contactId: contact.id,
    companyId: company?.id || "",
    dealId: deal?.id || "",
  };
}
