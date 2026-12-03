import { base, dayOffset } from "../domain/rules";
import type { Data, LeadStatus, Ref, Role, Stage } from "../domain/types";
const names = [
  "Marco Villanueva",
  "Isabel Dela Cruz",
  "Ramon Lim",
  "John Reyes",
  "Andrea Cruz",
  "Paolo Tan",
  "Mika Flores",
  "Luis Garcia",
  "Bea Ramos",
];
const roles: Role[] = [
  "Admin",
  "Manager",
  "Manager",
  "Agent",
  "Agent",
  "Agent",
  "Agent",
  "Agent",
  "Agent",
];
const teams = [
  "",
  "Growth",
  "Enterprise",
  "Growth",
  "Growth",
  "Growth",
  "Enterprise",
  "Enterprise",
  "Enterprise",
];
const first = [
  "Sofia",
  "Daniel",
  "Ella",
  "Kai",
  "Anton",
  "Jessa",
  "Gabriel",
  "Camille",
  "Miguel",
  "Lara",
  "Nico",
  "Maya",
  "Enzo",
  "Jana",
  "Santi",
  "Rina",
  "Miko",
  "Abby",
  "Drew",
  "Celine",
];
const last = [
  "Garcia",
  "Santos",
  "Reyes",
  "Aquino",
  "Cruz",
  "Lim",
  "Flores",
  "Ramos",
  "Tan",
  "Lopez",
  "Castro",
  "Diaz",
  "Yu",
];
const businesses = [
  "Maria's Boutique",
  "GreenLeaf Cafe",
  "TechStart PH",
  "Banyan Studio",
  "Sundown Coffee",
  "Luna Home",
  "Harbor Supply",
  "Studio Tala",
  "The Paper Nest",
  "Kape Collective",
  "Island Table",
  "Evergreen Works",
  "Sinta Creative",
  "Cove Market",
  "Balay Goods",
];
const stages: Stage[] = [
  {
    id: "qualified",
    name: "Qualified",
    type: "open",
    probability: 20,
    color: "#7771bc",
  },
  {
    id: "discovery",
    name: "Discovery",
    type: "open",
    probability: 40,
    color: "#3783b7",
  },
  {
    id: "proposal",
    name: "Proposal",
    type: "open",
    probability: 60,
    color: "#8d66b6",
  },
  {
    id: "negotiation",
    name: "Negotiation",
    type: "open",
    probability: 80,
    color: "#b28739",
  },
  {
    id: "won",
    name: "Closed Won",
    type: "won",
    probability: 100,
    color: "#258666",
  },
  {
    id: "lost",
    name: "Closed Lost",
    type: "lost",
    probability: 0,
    color: "#bd5865",
  },
];
const date = (offset: number) => dayOffset(offset) + "T08:00:00.000Z";
const stamp = (id: string, i: number) => ({
  ...base(id),
  createdAt: date(-i),
  updatedAt: date(-i),
});
const name = (i: number) =>
  first[i % first.length] +
  " " +
  last[Math.floor(i / first.length) % last.length];
export function seed(): Data {
  const users = names.map((name, i) => ({
    name,
    email: name.toLowerCase().replaceAll(" ", ".") + "@nexa.example",
    role: roles[i],
    team: teams[i],
    id: "u" + i,
    active: true,
  }));
  const owner = (i: number) => users[3 + (i % 6)].id;
  const companies = Array.from({ length: 45 }, (_, i) => ({
    ...stamp("company-" + i, 90 - i),
    name: businesses[i % 15] + (i < 15 ? "" : i < 30 ? " Studio" : " Trading"),
    industry: ["Retail", "Food & beverage", "Technology", "Creative services"][
      i % 4
    ],
    website: "",
    address: ["Makati, Metro Manila", "Cebu City", "Quezon City", "Davao City"][
      i % 4
    ],
    active: true,
    ownerId: owner(i),
  }));
  const contacts = Array.from({ length: 85 }, (_, i) => ({
    ...stamp("contact-" + i, 84 - i),
    name: name(i),
    email: "customer" + i + "@example.com",
    phone: "",
    active: true,
    companyId: "company-" + (1 + (i % 44)),
    ownerId: owner(i),
  }));
  const titles = [
    "Online store rebuild",
    "Website redesign",
    "Brand launch",
    "Local search package",
    "Digital campaign",
    "Website maintenance",
    "Brand identity",
    "E-commerce migration",
    "Landing page project",
    "Launch strategy",
  ];
  const deals = Array.from({ length: 90 }, (_, i) => {
    const stage = stages[(i + (i % 7 === 0 ? 2 : 0)) % stages.length],
      company = companies[1 + (i % 44)];
    return {
      ...stamp("deal-" + i, ((i * 3) % 75) + 6),
      title: titles[i % titles.length] + " · " + company.name,
      amount: (15_000 + ((i * 3137) % 105_000)) * 100,
      stageId: stage.id,
      ownerId: owner(i),
      companyId: company.id,
      contactIds: i < 85 ? [contacts[i].id] : [],
      close: dayOffset((i % 29) - 6),
      closedOn: stage.type === "open" ? "" : dayOffset(-(i % 26)),
      lossReason:
        stage.type === "lost"
          ? ["Price", "Competitor", "Timing", "Requirements"][i % 4]
          : "",
      outcomeNotes: "",
    };
  });
  const statuses: LeadStatus[] = [
    "New",
    "Contacted",
    "Qualified",
    "Unqualified",
    "Converted",
  ];
  const leads = Array.from({ length: 120 }, (_, i) => {
    const status = i === 0 ? "New" : statuses[i < 86 ? i % 5 : i % 4],
      linked = status === "Converted" ? deals[i - 1] : undefined;
    return {
      ...stamp("lead-" + i, i === 0 ? 0 : (i * 7) % 85),
      name: i === 0 ? "Maria Santos" : name(i + 100),
      email:
        i === 0 ? "maria.boutique@example.com" : "lead" + i + "@example.com",
      phone: "",
      source: ["Facebook", "Website", "Referral", "Email", "Phone"][i % 5],
      service: [
        "E-commerce",
        "Website development",
        "Branding",
        "Digital marketing",
      ][i % 4],
      ownerId: i === 0 ? "u4" : linked?.ownerId || owner(i),
      company:
        i === 0
          ? "Maria's Boutique"
          : linked
            ? companies.find((c) => c.id === linked.companyId)!.name
            : "",
      status,
      notes:
        i === 0
          ? "Maria asked for an online storefront for her clothing boutique. Estimated project: ₱45,000."
          : status === "Qualified"
            ? "Budget and timeline confirmed in discovery."
            : "",
      budget: i === 0 ? 4_500_000 : 0,
      timeline: i === 0 ? "Six weeks" : "",
      reason: status === "Unqualified" ? "Not a fit for current services" : "",
      contactId: linked?.contactIds[0],
      companyId: linked?.companyId,
      dealId: linked?.id,
    };
  });
  for (const l of leads) {
    const x = deals.find((d) => d.id === l.dealId);
    if (x) Object.assign(x, { leadId: l.id });
  }
  // Leave Maria's company available for an explicit choice or a new conversion, not as a seeded duplicate.
  companies[0].name = "Acacia Commerce";
  const activities = Array.from({ length: 250 }, (_, i) => {
    const deal = deals[i % 90],
      lead = leads[i % 120],
      ref: Ref =
        i % 5 === 0
          ? { type: "leads", id: lead.id }
          : { type: "deals", id: deal.id };
    const logged = i % 8 < 3;
    return {
      ...stamp("activity-" + i, 28 + (i % 12)),
      title: [
        "Discovery call",
        "Proposal review",
        "Sent project estimate",
        "Check in with customer",
        "Confirm deliverables",
        "Requirements workshop",
      ][i % 6],
      type: logged
        ? ["Call", "Meeting", "Email Log"][i % 3]
        : ["Follow-up Task", "Meeting", "Internal Task"][i % 3],
      ownerId: ref.type === "leads" ? lead.ownerId : deal.ownerId,
      date: dayOffset(logged ? (-i % 15) - 1 : (i % 22) - 8),
      notes: logged
        ? "Discussed next steps and captured the agreed follow-up."
        : "",
      ref,
      completedAt: !logged && i % 7 < 3 ? date(-i % 8) : "",
      logged,
    };
  });
  const events = deals.flatMap((deal, i) => {
    const stage = stages.find((s) => s.id === deal.stageId)!;
    return [
      {
        ...stamp("event-origin-" + i, ((i * 3) % 75) + 6),
        ref: { type: "deals" as const, id: deal.id },
        actorId: deal.ownerId,
        kind: "stage",
        label: "Opportunity created",
        to: stage.id === "qualified" ? "Discovery" : "Qualified",
      },
      {
        ...stamp("event-stage-" + i, i % 26),
        ref: { type: "deals" as const, id: deal.id },
        actorId: deal.ownerId,
        kind: "stage",
        label: "Stage changed",
        from: stage.id === "qualified" ? "Discovery" : "Qualified",
        to: stage.name,
      },
    ];
  });
  return {
    users,
    companies,
    contacts,
    deals,
    leads,
    stages: structuredClone(stages),
    activities,
    events,
    workspace: "Nexa Digital Solutions",
  };
}
