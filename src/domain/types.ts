export type Role = "Admin" | "Manager" | "Agent";
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  team: string;
  active: boolean;
};
export type Entity = "leads" | "contacts" | "companies" | "deals";
export type Ref = { type: Entity; id: string };
export type Base = { id: string; createdAt: string; updatedAt: string };
export type LeadStatus =
  | "New"
  | "Contacted"
  | "Qualified"
  | "Unqualified"
  | "Converted";
export type Lead = Base & {
  name: string;
  email: string;
  phone: string;
  source: string;
  service: string;
  ownerId: string;
  status: LeadStatus;
  company: string;
  notes: string;
  budget: number;
  timeline: string;
  reason: string;
  contactId?: string;
  companyId?: string;
  dealId?: string;
};
export type Contact = Base & {
  name: string;
  email: string;
  phone: string;
  ownerId: string;
  companyId: string;
  active: boolean;
};
export type Company = Base & {
  name: string;
  industry: string;
  website: string;
  address: string;
  ownerId: string;
  active: boolean;
};
export type Deal = Base & {
  title: string;
  amount: number;
  stageId: string;
  ownerId: string;
  contactIds: string[];
  companyId: string;
  close: string;
  closedOn: string;
  lossReason: string;
  outcomeNotes: string;
  leadId?: string;
};
export type Stage = {
  id: string;
  name: string;
  probability: number;
  type: "open" | "won" | "lost";
  color: string;
};
export type Activity = Base & {
  title: string;
  type: string;
  ownerId: string;
  date: string;
  notes: string;
  ref: Ref;
  completedAt: string;
  logged: boolean;
};
export type Event = Base & {
  ref: Ref;
  actorId: string;
  kind: string;
  label: string;
  from?: string;
  to?: string;
};
export type Data = {
  users: User[];
  leads: Lead[];
  contacts: Contact[];
  companies: Company[];
  deals: Deal[];
  stages: Stage[];
  activities: Activity[];
  events: Event[];
  workspace: string;
};
export type Fields = Record<string, string>;
