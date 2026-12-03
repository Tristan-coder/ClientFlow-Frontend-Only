import {
  activityTypes,
  base,
  canSee,
  contactInfo,
  day,
  findDuplicates,
  log,
  owned,
  required,
  validDate,
} from "./rules";
import type {
  Activity,
  Company,
  Contact,
  Data,
  Entity,
  Fields,
  Ref,
  User,
} from "./types";
export function saveContact(d: Data, u: User, f: Fields, id?: string) {
  const old = d.contacts.find((x) => x.id === id);
  if (id && (!old || !owned(d, u, old.ownerId)))
    throw Error("You cannot edit this contact.");
  const info = contactInfo(f),
    companyId = f.companyId || "";
  if (
    findDuplicates(d, info, id).some((x) =>
      d.contacts.includes(x as Contact),
    ) &&
    !f.allowDuplicate
  )
    throw Error("Possible duplicate contact. Review the match first.");
  if (
    companyId &&
    (!canSee(d, u, { type: "companies", id: companyId }) ||
      !d.companies.some(
        (x) => x.id === companyId && (x.active || old?.companyId === x.id),
      ))
  )
    throw Error("Choose an accessible company.");
  if (
    old &&
    companyId !== old.companyId &&
    companyId &&
    d.deals.some(
      (x) =>
        x.contactIds.includes(old.id) &&
        x.companyId &&
        x.companyId !== companyId,
    )
  )
    throw Error(
      "An existing opportunity links this contact to a different company.",
    );
  const x = {
    ...(old || base()),
    ...info,
    name: required(f.name, "Full name"),
    companyId,
    active: old?.active ?? true,
    ownerId: old?.ownerId || u.id,
    updatedAt: new Date().toISOString(),
  };
  if (old) Object.assign(old, x);
  else d.contacts.unshift(x);
  return x;
}
export function saveCompany(d: Data, u: User, f: Fields, id?: string) {
  const old = d.companies.find((x) => x.id === id);
  if (id && (!old || !owned(d, u, old.ownerId)))
    throw Error("You cannot edit this company.");
  const name = required(f.name, "Company name"),
    website = f.website?.trim() || "";
  if (website) {
    let url: URL;
    try {
      url = new URL(website);
    } catch {
      throw Error("Use a full website URL.");
    }
    if (!["https:", "http:"].includes(url.protocol))
      throw Error("Use an HTTP or HTTPS website.");
  }
  if (
    d.companies.some(
      (x) => x.id !== id && x.name.toLowerCase() === name.toLowerCase(),
    ) &&
    !f.allowDuplicate
  )
    throw Error(
      "A company already uses this name. Confirm if it is a separate company.",
    );
  const x = {
    ...(old || base()),
    name,
    website,
    industry: f.industry?.trim() || "",
    address: f.address?.trim() || "",
    ownerId: old?.ownerId || u.id,
    active: old?.active ?? true,
    updatedAt: new Date().toISOString(),
  } satisfies Company;
  if (old) Object.assign(old, x);
  else d.companies.unshift(x);
  return x;
}
export function archive(d: Data, u: User, ref: Ref) {
  if (ref.type !== "companies" && ref.type !== "contacts")
    throw Error("Only companies or contacts can be archived.");
  const x = d[ref.type].find((x) => x.id === ref.id);
  if (!x || !owned(d, u, x.ownerId))
    throw Error("You cannot change this record.");
  x.active = !x.active;
  x.updatedAt = new Date().toISOString();
  log(
    d,
    u,
    ref,
    "archive",
    x.active ? "Restored" : "Archived; history retained",
  );
}
export function saveActivity(d: Data, u: User, f: Fields, id?: string) {
  const old = d.activities.find((x) => x.id === id);
  if (id && (!old || !owned(d, u, old.ownerId) || old.completedAt))
    throw Error("You cannot edit this activity.");
  const ref = { type: f.entityType as Entity, id: f.entityId };
  if (
    !["leads", "contacts", "companies", "deals"].includes(ref.type) ||
    !canSee(d, u, ref)
  )
    throw Error("Choose an accessible related record.");
  if (!activityTypes.includes(f.type)) throw Error("Choose an activity type.");
  const logged =
    old?.logged ??
    (f.logged === "yes" || f.type === "Note" || f.type === "Email Log");
  const date = validDate(f.date, logged ? "interaction date" : "due date");
  if (logged && date > day())
    throw Error("Interaction date cannot be in the future.");
  const next: Activity = {
    ...(old || base()),
    title: required(f.title, "Title"),
    type: f.type,
    ownerId: old?.ownerId || u.id,
    date,
    notes: f.notes?.trim() || "",
    ref,
    completedAt: "",
    logged,
    updatedAt: new Date().toISOString(),
  };
  if (old) Object.assign(old, next);
  else d.activities.unshift(next);
  return next;
}
export function completeActivity(d: Data, u: User, id: string) {
  const x = d.activities.find((x) => x.id === id);
  if (!x || !owned(d, u, x.ownerId) || x.logged)
    throw Error("You cannot complete this activity.");
  if (!x.completedAt) x.completedAt = x.updatedAt = new Date().toISOString();
}
export function saveUser(d: Data, u: User, f: Fields, id?: string) {
  if (!u.active || u.role === "Agent")
    throw Error("Team management is restricted.");
  const old = d.users.find((x) => x.id === id);
  if (
    id &&
    (!old ||
      old.role === "Admin" ||
      (u.role === "Manager" && (old.team !== u.team || old.role !== "Agent")))
  )
    throw Error("You cannot edit this user.");
  const { email } = contactInfo({ email: f.email });
  if (
    d.users.some(
      (x) => x.id !== id && x.email.toLowerCase() === email.toLowerCase(),
    )
  )
    throw Error("This email is already in use.");
  const team = u.role === "Manager" ? u.team : f.team;
  if (!["Growth", "Enterprise"].includes(team)) throw Error("Choose a team.");
  const x = {
    id: old?.id || crypto.randomUUID(),
    name: required(f.name, "Name"),
    email,
    role: old?.role || ("Agent" as const),
    team,
    active: f.active === "yes",
  };
  if (
    old &&
    old.active &&
    !x.active &&
    ([
      ...d.leads.filter(
        (l) => l.status !== "Converted" && l.status !== "Unqualified",
      ),
      ...d.deals.filter(
        (l) => d.stages.find((s) => s.id === l.stageId)?.type === "open",
      ),
    ].some((x) => x.ownerId === id) ||
      d.activities.some((x) => x.ownerId === id && !x.completedAt && !x.logged))
  )
    throw Error(
      "Transfer open leads and opportunities and complete pending follow-ups before deactivating this user.",
    );
  if (old) Object.assign(old, x);
  else d.users.push(x);
}
