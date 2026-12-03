import { z } from "zod";
import type {
  Activity,
  Data,
  Deal,
  Entity,
  Event,
  Fields,
  Ref,
  User,
} from "./types";
export const sources = [
  "Facebook",
  "Email",
  "Website",
  "Referral",
  "Phone",
  "Other",
];
export const services = [
  "Website development",
  "E-commerce",
  "Branding",
  "Digital marketing",
  "Other",
];
export const leadStatuses = [
  "New",
  "Contacted",
  "Qualified",
  "Unqualified",
  "Converted",
] as const;
export const activityTypes = [
  "Call",
  "Meeting",
  "Email Log",
  "Follow-up Task",
  "Internal Task",
  "Note",
];
export const reasons = [
  "Price",
  "Competitor",
  "Timing",
  "No response",
  "Requirements",
  "Other",
];
export const day = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return day(d);
};
export const elapsed = (a: Activity, today = day()) =>
  !a.logged && !a.completedAt && a.date < today;
export const money = (v: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: v % 100 ? 2 : 0,
    minimumFractionDigits: v % 100 ? 2 : 0,
  }).format(v / 100);
export const minor = (v: string) => {
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(v))
    throw Error("Enter a non-negative peso amount with at most two decimals.");
  const [w, c = ""] = v.split(".");
  return Number(w) * 100 + Number(c.padEnd(2, "0"));
};
export const base = (id = crypto.randomUUID() as string) => {
  const now = new Date().toISOString();
  return { id, createdAt: now, updatedAt: now };
};
export const required = (v: string | undefined, label: string) => {
  if (!v?.trim()) throw Error(label + " is required.");
  return v.trim();
};
export const validDate = (v: string, label: string) => {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
    !Number.isFinite(Date.parse(v)) ||
    new Date(v).toISOString().slice(0, 10) !== v
  )
    throw Error("Enter a valid " + label + ".");
  return v;
};
export const contactInfo = (f: Fields) => {
  const email = f.email?.trim() || "",
    phone = f.phone?.trim() || "";
  if (!email && !phone) throw Error("Enter an email address or phone number.");
  if (email && !z.string().email().safeParse(email).success)
    throw Error("Enter a valid email address.");
  if (
    phone &&
    (!/^\+?[\d .()-]+$/.test(phone) ||
      digits(phone).length < 7 ||
      digits(phone).length > 15)
  )
    throw Error("Enter a valid phone number.");
  return { email, phone };
};
const phoneDigits = (v: string) => v.replace(/\D/g, "");
export const digits = (v: string) => {
  const p = phoneDigits(v);
  return p.length === 11 && p.startsWith("09") ? "63" + p.slice(1) : p;
};
export const matches = (
  a: { email: string; phone: string },
  b: { email: string; phone: string },
) =>
  Boolean(
    (a.email && b.email && a.email.toLowerCase() === b.email.toLowerCase()) ||
      (a.phone && b.phone && digits(a.phone) === digits(b.phone)),
  );
export const findDuplicates = (
  d: Data,
  f: { email: string; phone: string },
  skip?: string,
) => [...d.leads, ...d.contacts].filter((x) => x.id !== skip && matches(x, f));
export const owned = (d: Data, u: User, id: string) =>
  u.active &&
  (u.role === "Admin" ||
    id === u.id ||
    (u.role === "Manager" &&
      d.users.some((x) => x.id === id && x.team === u.team)));
export const scope = <T extends { ownerId: string }>(
  d: Data,
  u: User,
  rows: T[],
) => rows.filter((x) => owned(d, u, x.ownerId));
export const assignable = (d: Data, u: User) =>
  d.users.filter((x) => x.active && x.role === "Agent" && owned(d, u, x.id));
export const getUser = (d: Data, id: string) =>
  d.users.find((x) => x.id === id);
export const getStage = (d: Data, id: string) =>
  d.stages.find((x) => x.id === id);
export const getRecord = (d: Data, ref: Ref) =>
  d[ref.type].find((x) => x.id === ref.id);
export const canSee = (d: Data, u: User, ref: Ref) => {
  const x = getRecord(d, ref);
  if (!x) return false;
  if (owned(d, u, x.ownerId)) return true;
  if (ref.type === "contacts" || ref.type === "companies") {
    return (
      scope(d, u, d.deals).some((a) =>
        ref.type === "contacts"
          ? a.contactIds.includes(ref.id)
          : a.companyId === ref.id,
      ) ||
      (ref.type === "companies" &&
        scope(d, u, d.contacts).some((c) => c.companyId === ref.id))
    );
  }
  return false;
};
export const recordName = (d: Data, r: Ref) => {
  const x = getRecord(d, r);
  return x ? ("title" in x ? x.title : x.name) : "Unavailable record";
};
export const optionsFor = (
  d: Data,
  u: User,
  type: Entity,
  activeOnly = false,
) =>
  d[type]
    .filter(
      (x) =>
        canSee(d, u, { type, id: x.id }) &&
        (!activeOnly || !("active" in x) || x.active),
    )
    .map((x) => [x.id, "title" in x ? x.title : x.name] as const);
export const log = (
  d: Data,
  u: User,
  ref: Ref,
  kind: string,
  label: string,
  from?: string,
  to?: string,
): Event => {
  const e = { ...base(), ref, actorId: u.id, kind, label, from, to };
  d.events.push(e);
  return e;
};
export const openDeals = (d: Data, deals: Deal[]) =>
  deals.filter((x) => getStage(d, x.stageId)?.type === "open");
export const weighted = (d: Data, deal: Deal) => {
  const s = getStage(d, deal.stageId);
  return s?.type === "open"
    ? Math.round((deal.amount * s.probability) / 100)
    : 0;
};
export const total = (arr: Deal[]) => arr.reduce((v, x) => v + x.amount, 0);
export const within = (value: string, from: string, to: string) =>
  !!value &&
  (!from || value.slice(0, 10) >= from) &&
  (!to || value.slice(0, 10) <= to);
export const percentage = (n: number, d: number) =>
  d ? Math.round((n * 1000) / d) / 10 : 0;
