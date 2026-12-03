import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  Clock3,
  ContactRound,
  Layers3,
  Plus,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useWorkspace } from "../app/context";
import { measure } from "../domain/metrics";
import {
  day,
  dayOffset,
  getStage,
  getUser,
  money,
  total,
} from "../domain/rules";
import { displayDate, refPath } from "../components/records";
import { Badge, ButtonLink, Empty, Heading, Panel } from "../components/ui";
import { LeadBadge } from "./Leads";
const n = (x: number) => x.toLocaleString("en-PH");
const scopeLabel = {
  Admin: "Company overview",
  Manager: "Team overview",
  Agent: "Personal overview",
} as const;
export function Dashboard() {
  const { d, u } = useWorkspace();
  const m = measure(d, u),
    current = day();
  const cards = [
    [
      "New leads",
      n(m.leads.filter((x) => x.status === "New").length),
      ContactRound,
      "Awaiting first contact",
      "/leads",
      "lilac",
    ],
    [
      "Open pipeline",
      money(m.pipeline),
      Layers3,
      n(m.open.length) + " active opportunities",
      "/pipeline",
      "mint",
    ],
    [
      "Booked sales",
      money(m.booked),
      CircleDollarSign,
      n(m.won.length) + " closed-won opportunities",
      "/deals",
      "gold",
    ],
    [
      "Overdue follow-ups",
      n(m.overdue.length),
      Clock3,
      "Actions past their due date",
      "/activities",
      "rose",
    ],
  ] as const;
  const stages = d.stages
    .filter((s) => s.type === "open")
    .map((s) => ({ s, deals: m.open.filter((x) => x.stageId === s.id) }));
  const max = Math.max(1, ...stages.map((x) => total(x.deals)));
  const due = [...m.pending]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);
  const latest = [...m.leads]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);
  const closing = [...m.open]
    .filter((x) => x.close >= current && x.close <= dayOffset(7))
    .sort((a, b) => a.close.localeCompare(b.close))
    .slice(0, 4);
  return (
    <>
      <Heading
        title="Sales overview"
        subtitle="Track opportunities and see what needs attention today."
      >
        <ButtonLink to="/leads/new">
          <Plus size={17} /> New lead
        </ButtonLink>
      </Heading>
      <section className="dashboard-hero">
        <div className="hero-copy">
          <span className="hero-label">
            <i /> {scopeLabel[u.role]}
          </span>
          <h2>Good to see you, {u.name.split(" ")[0]}.</h2>
          <p>
            {u.role === "Admin"
              ? "Here’s what’s happening across your sales workspace."
              : u.role === "Manager"
                ? "Here’s what’s happening across your sales team."
                : "Here are your active deals and next steps."}
          </p>
          <Link className="hero-button" to="/pipeline">
            Explore pipeline <ArrowUpRight size={16} />
          </Link>
        </div>
        <svg className="hero-art" viewBox="0 0 400 210" aria-hidden="true">
          <defs>
            <linearGradient id="hero-fill" x2="0" y2="1">
              <stop stopColor="#b7df8b" stopOpacity=".4" />
              <stop offset="1" stopColor="#b7df8b" stopOpacity="0" />
            </linearGradient>
            <pattern
              id="hero-grid"
              width="30"
              height="30"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M0 30V0H30"
                fill="none"
                stroke="#d4efc7"
                strokeOpacity=".18"
              />
            </pattern>
          </defs>
          <path fill="url(#hero-grid)" d="M0 0h400v210H0z" />
          <path
            d="M5 174 73 142 122 155 190 94 239 115 309 50 359 61 400 14v196H5Z"
            fill="url(#hero-fill)"
          />
          <path
            d="M5 174 73 142 122 155 190 94 239 115 309 50 359 61 400 14"
            stroke="#c5e99e"
            strokeWidth="3"
            fill="none"
          />
          <circle
            cx="309"
            cy="50"
            r="7"
            fill="#e1f8bf"
            stroke="#486750"
            strokeWidth="3"
          />
          <circle
            cx="190"
            cy="94"
            r="6"
            fill="#e1f8bf"
            stroke="#486750"
            strokeWidth="3"
          />
          <circle
            cx="122"
            cy="155"
            r="5"
            fill="#e1f8bf"
            stroke="#486750"
            strokeWidth="3"
          />
        </svg>
      </section>
      <div className="metric-grid">
        {cards.map(([label, value, Icon, desc, to, tone]) => (
          <Link to={to} className="metric" key={label}>
            <span className={"metric-icon " + tone}>
              <Icon size={18} />
            </span>
            <ArrowUpRight className="metric-arrow" size={16} />
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{desc}</small>
          </Link>
        ))}
      </div>
      <div className="dashboard-grid">
        <Panel
          title="Pipeline by stage"
          action={
            <Link className="text-button" to="/pipeline">
              View pipeline <ArrowRight size={15} />
            </Link>
          }
        >
          <div className="forecast">
            <span className="soft-icon">
              <TrendingUp size={18} />
            </span>
            <div>
              <small>Weighted open forecast</small>
              <strong>{money(m.forecast)}</strong>
            </div>
            <Badge tone="green">Open deals only</Badge>
          </div>
          <div className="bars">
            {stages.map(({ s, deals }) => (
              <div key={s.id}>
                <div>
                  <span>
                    <i className="dot" style={{ background: s.color }} />
                    {s.name}
                  </span>
                  <strong>{money(total(deals))}</strong>
                </div>
                <div className="track">
                  <i
                    style={{
                      width: (total(deals) / max) * 100 + "%",
                      background: s.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title="Follow-up queue"
          action={
            <Link to="/activities" className="text-button">
              All activities <ArrowRight size={15} />
            </Link>
          }
        >
          {due.length ? (
            <ul className="simple-list queue">
              {due.map((x) => (
                <li key={x.id}>
                  <span className="soft-icon">
                    <CalendarDays size={16} />
                  </span>
                  <div className="grow">
                    <Link to={refPath(x.ref)}>{x.title}</Link>
                    <small>
                      {getUser(d, x.ownerId)?.name} · {displayDate(x.date)}
                    </small>
                  </div>
                  <Badge tone={x.date < current ? "red" : "blue"}>
                    {x.date < current
                      ? "Overdue"
                      : x.date === current
                        ? "Today"
                        : "Upcoming"}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              title="You’re caught up"
              detail="No pending activities in this workspace."
            />
          )}
        </Panel>
        <Panel
          title="Recent inquiries"
          action={
            <Link className="text-button" to="/leads">
              View leads <ArrowRight size={15} />
            </Link>
          }
        >
          {latest.length ? (
            <ul className="simple-list queue">
              {latest.map((x) => (
                <li key={x.id}>
                  <span className="avatar mini">
                    {x.name
                      .split(" ")
                      .map((v) => v[0])
                      .slice(0, 2)
                      .join("")}
                  </span>
                  <div className="grow">
                    <Link to={"/leads/" + x.id}>{x.name}</Link>
                    <small>
                      {x.service} · {x.source}
                    </small>
                  </div>
                  <LeadBadge value={x.status} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty />
          )}
        </Panel>
        <Panel
          title={u.role === "Agent" ? "Closing this week" : "Sales signals"}
          action={
            u.role !== "Agent" ? (
              <Link className="text-button" to="/reports">
                Open reports <ArrowRight size={15} />
              </Link>
            ) : undefined
          }
        >
          {u.role !== "Agent" && (
            <div className="signal">
              <span className="soft-icon">
                <Target size={18} />
              </span>
              <div>
                <strong>{m.conversion}%</strong>
                <small>Lead conversion · all created leads</small>
              </div>
              <span className="soft-icon">
                <Users size={18} />
              </span>
              <div>
                <strong>{m.leads.length}</strong>
                <small>Leads in scope</small>
              </div>
            </div>
          )}
          {closing.length ? (
            <ul className="simple-list">
              {closing.map((x) => (
                <li key={x.id}>
                  <Link to={"/deals/" + x.id}>{x.title}</Link>
                  <span>
                    {getStage(d, x.stageId)?.name} · {displayDate(x.close)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No deals due in the next 7 days" />
          )}
          <footer className="panel-footer">
            <ArrowDownRight size={15} /> Booked sales are not payments received.
          </footer>
        </Panel>
      </div>
    </>
  );
}
