import { lazy, Suspense, useEffect, useState } from "react";
import {
  HashRouter,
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronsLeft,
  ContactRound,
  History,
  Kanban,
  LayoutDashboard,
  Menu,
  Search,
  Settings2,
  Target,
  UserRoundPlus,
  Users,
  X,
} from "lucide-react";
import { Repository } from "../data/repository";
import { canSee, day, scope } from "../domain/rules";
import type { Data, Entity, Role } from "../domain/types";
import { Workspace, useWorkspace } from "./context";
import { Badge, ButtonLink, Empty, Heading } from "../components/ui";
const repo = new Repository();
const Dashboard = lazy(() =>
  import("../features/Dashboard").then((m) => ({ default: m.Dashboard })),
);
const Leads = lazy(() =>
  import("../features/Leads").then((m) => ({ default: m.Leads })),
);
const LeadDetail = lazy(() =>
  import("../features/Leads").then((m) => ({ default: m.LeadDetail })),
);
const LeadForm = lazy(() =>
  import("../features/Leads").then((m) => ({ default: m.LeadForm })),
);
const Deals = lazy(() =>
  import("../features/Deals").then((m) => ({ default: m.Deals })),
);
const DealDetail = lazy(() =>
  import("../features/Deals").then((m) => ({ default: m.DealDetail })),
);
const DealForm = lazy(() =>
  import("../features/Deals").then((m) => ({ default: m.DealForm })),
);
const Pipeline = lazy(() =>
  import("../features/Pipeline").then((m) => ({ default: m.Pipeline })),
);
const Customers = lazy(() =>
  import("../features/Customers").then((m) => ({ default: m.Customers })),
);
const Customer = lazy(() =>
  import("../features/Customers").then((m) => ({ default: m.Customer })),
);
const Activities = lazy(() =>
  import("../features/Productivity").then((m) => ({ default: m.Activities })),
);
const Calendar = lazy(() =>
  import("../features/Productivity").then((m) => ({ default: m.Calendar })),
);
const Notifications = lazy(() =>
  import("../features/Productivity").then((m) => ({
    default: m.Notifications,
  })),
);
const Reports = lazy(() =>
  import("../features/Management").then((m) => ({ default: m.Reports })),
);
const Team = lazy(() =>
  import("../features/Management").then((m) => ({ default: m.Team })),
);
const HistoryView = lazy(() =>
  import("../features/Management").then((m) => ({ default: m.History })),
);
const Settings = lazy(() =>
  import("../features/Management").then((m) => ({ default: m.Settings })),
);
const nav = [
  [
    "Workspace",
    [
      ["Dashboard", "dashboard", LayoutDashboard],
      ["Leads", "leads", UserRoundPlus],
      ["Contacts", "contacts", ContactRound],
      ["Companies", "companies", Building2],
      ["Deals", "deals", Target],
      ["Sales Pipeline", "pipeline", Kanban],
    ],
  ],
  [
    "Productivity",
    [
      ["Activities", "activities", Activity],
      ["Calendar", "calendar", CalendarDays],
      ["Notifications", "notifications", Bell],
    ],
  ],
  [
    "Management",
    [
      ["Reports & Analytics", "reports", BarChart3],
      ["Team Management", "team", Users],
      ["Activity History", "history", History],
      ["Settings", "settings", Settings2],
    ],
  ],
] as const;
const roleAllowed = (role: Role, path: string) =>
  path === "settings"
    ? role === "Admin"
    : ["reports", "team", "history"].includes(path)
      ? role !== "Agent"
      : true;
const initials = (v: string) =>
  v
    .split(" ")
    .slice(0, 2)
    .map((x) => x[0])
    .join("");
function Shell() {
  const { d, u, select } = useWorkspace(),
    loc = useLocation(),
    navigate = useNavigate();
  const [drawer, setDrawer] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [account, setAccount] = useState(false),
    [search, setSearch] = useState(""),
    [focus, setFocus] = useState(false);
  useEffect(() => {
    setDrawer(false);
    setAccount(false);
    setSearch("");
    setFocus(false);
  }, [loc.pathname]);
  const reminders = scope(d, u, d.activities).filter(
    (a) => !a.completedAt && !a.logged && a.date <= day(),
  ).length;
  const needle = search.trim().toLowerCase();
  const results =
    needle.length < 2
      ? []
      : (["leads", "contacts", "companies", "deals"] as Entity[])
          .flatMap((type) =>
            d[type].flatMap((x) => {
              const name = "title" in x ? x.title : x.name;
              return name.toLowerCase().includes(needle) &&
                canSee(d, u, { type, id: x.id })
                ? [{ type, id: x.id, name }]
                : [];
            }),
          )
          .slice(0, 8);
  return (
    <div className={"shell" + (collapsed ? " collapsed" : "")}>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>("#main")?.focus();
        }}
      >
        Skip to content
      </a>
      {drawer && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className={"sidebar" + (drawer ? " open" : "")}>
        <Link to="/dashboard" className="logo">
          <img
            width="42"
            height="42"
            src={import.meta.env.BASE_URL + "brand.svg"}
            alt=""
          />
          <span>
            <strong>
              ClientFlow<span>.</span>
            </strong>
            <small>SALES WORKSPACE</small>
          </span>
        </Link>
        <div className="workspace-name">
          <span className="soft-icon">
            <Building2 size={16} />
          </span>
          <div>
            <strong>{d.workspace}</strong>
            <small>Demo organization</small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          {nav.map(([label, items]) => {
            const links = items.filter(([, key]) => roleAllowed(u.role, key));
            return (
              links.length > 0 && (
                <section key={label}>
                  <h2>{label}</h2>
                  {links.map(([text, key, Icon]) => (
                    <NavLink
                      to={"/" + key}
                      key={key}
                      title={text}
                      end={key === "dashboard"}
                      onClick={() => setDrawer(false)}
                    >
                      <Icon size={17} />
                      <span>{text}</span>
                      {key === "notifications" && reminders > 0 && (
                        <small>{reminders}</small>
                      )}
                    </NavLink>
                  ))}
                </section>
              )
            );
          })}
        </nav>
        <footer>
          <span className="demo-foot">
            <i /> Local demo
          </span>
          <button
            className="icon-button collapse"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed(!collapsed)}
          >
            <ChevronsLeft size={17} />
          </button>
          <button
            className="icon-button drawer-close"
            aria-label="Close menu"
            onClick={() => setDrawer(false)}
          >
            <X size={17} />
          </button>
        </footer>
      </aside>
      <div className="surface">
        <div className="topbar">
          <button
            className="icon-button mobile-nav"
            aria-label="Open navigation"
            onClick={() => setDrawer(true)}
          >
            <Menu size={20} />
          </button>
          <div className="top-label">
            Workspace <span>/</span>{" "}
            <b>
              {nav
                .flatMap(([, items]) => [...items])
                .find(([, path]) => loc.pathname.split("/")[1] === path)?.[0] ||
                "Overview"}
            </b>
          </div>
          <div className="top-right">
            <div
              className="global-wrap"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
              }}
            >
              <label className="global">
                <Search size={16} />
                <input
                  aria-label="Search workspace"
                  placeholder="Search workspace…"
                  value={search}
                  onFocus={() => setFocus(true)}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setFocus(false);
                    if (e.key === "Enter" && results[0])
                      navigate("/" + results[0].type + "/" + results[0].id);
                  }}
                />
              </label>
              {focus && needle.length > 1 && (
                <div className="dropdown search-menu">
                  {results.length ? (
                    results.map((x) => (
                      <Link key={x.id} to={"/" + x.type + "/" + x.id}>
                        {x.name}
                        <small>{x.type}</small>
                      </Link>
                    ))
                  ) : (
                    <p>No matching records.</p>
                  )}
                </div>
              )}
            </div>
            <Link
              className="icon-button bell"
              to="/notifications"
              aria-label={
                "Notifications" + (reminders ? ", " + reminders + " due" : "")
              }
            >
              <Bell size={19} />
              {reminders > 0 && <i />}
            </Link>
            <div
              className="account-wrap"
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                  setAccount(false);
              }}
            >
              <button
                className="account"
                aria-label="Switch demo account"
                aria-expanded={account}
                onClick={() => setAccount(!account)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setAccount(false);
                }}
              >
                <span className="avatar">{initials(u.name)}</span>
                <span className="account-name">
                  <strong>{u.name}</strong>
                  <small>{u.role}</small>
                </span>
                <ChevronDown size={14} />
              </button>
              {account && (
                <div className="dropdown accounts">
                  <h2>Switch demo account</h2>
                  <small>Same browser data, different roles.</small>
                  {d.users
                    .filter((x) => x.active)
                    .map((x) => (
                      <button
                        key={x.id}
                        onClick={() => {
                          select(x.id);
                          setAccount(false);
                          navigate("/dashboard");
                        }}
                      >
                        <span className="avatar mini">{initials(x.name)}</span>
                        <span>
                          {x.name}
                          <small>{x.team || "All teams"}</small>
                        </span>
                        <Badge tone={x.id === u.id ? "green" : "gray"}>
                          {x.role}
                        </Badge>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <main id="main" tabIndex={-1}>
          <Suspense fallback={<p className="loading">Loading workspace…</p>}>
            <Outlet />
          </Suspense>
        </main>
        <div className="app-footer">
          ClientFlow CRM <span>·</span> Fictional data stored in this browser
        </div>
      </div>
    </div>
  );
}
function Restricted({
  page,
  children,
}: {
  page: string;
  children: React.ReactNode;
}) {
  const { u } = useWorkspace();
  return roleAllowed(u.role, page) ? (
    children
  ) : (
    <>
      <Heading
        title="Restricted access"
        subtitle="Your selected demo account cannot open this workspace."
      />
      <ButtonLink to="/dashboard">Return to dashboard</ButtonLink>
    </>
  );
}
export function App() {
  const [d, setD] = useState<Data>(),
    [actor, setActor] = useState(() => {
      try {
        return sessionStorage.getItem("clientflow-actor") || "u0";
      } catch {
        return "u0";
      }
    });
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [, setMinute] = useState(0);
  useEffect(() => {
    const s = repo.watch(setD, (e) =>
      setError(e instanceof Error ? e.message : "Storage unavailable."),
    );
    return () => s.unsubscribe();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4800);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const t = setInterval(() => setMinute((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, []);
  const u =
    d?.users.find((x) => x.id === actor && x.active) ||
    d?.users.find((x) => x.role === "Admin" && x.active);
  if (error)
    return <Empty title="Browser storage is unavailable" detail={error} />;
  if (!d || !u) return <p className="loading">Opening ClientFlow…</p>;
  const select = (id: string) => {
    setActor(id);
    try {
      sessionStorage.setItem("clientflow-actor", id);
    } catch {
      /* demo still works for this tab */
    }
  };
  return (
    <Workspace.Provider
      value={{
        d,
        u,
        select,
        tell: setNotice,
        reset: async () => {
          await repo.reset(u.id);
          setNotice("Demo data restored");
        },
        change: async (fn, message) => {
          const value = await repo.change(u.id, fn);
          if (message) setNotice(message);
          return value;
        },
      }}
    >
      <HashRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Navigate replace to="/dashboard" />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="leads" element={<Leads />} />
            <Route path="leads/new" element={<LeadForm />} />
            <Route path="leads/:id" element={<LeadDetail />} />
            <Route
              path="contacts"
              element={<Customers key="contacts" type="contacts" />}
            />
            <Route
              path="contacts/:id"
              element={<Customer key="contact" type="contacts" />}
            />
            <Route
              path="companies"
              element={<Customers key="companies" type="companies" />}
            />
            <Route
              path="companies/:id"
              element={<Customer key="company" type="companies" />}
            />
            <Route path="deals" element={<Deals />} />
            <Route path="deals/new" element={<DealForm />} />
            <Route path="deals/:id" element={<DealDetail />} />
            <Route path="pipeline" element={<Pipeline />} />
            <Route path="activities" element={<Activities />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="notifications" element={<Notifications />} />
            <Route
              path="reports"
              element={
                <Restricted page="reports">
                  <Reports />
                </Restricted>
              }
            />
            <Route
              path="team"
              element={
                <Restricted page="team">
                  <Team />
                </Restricted>
              }
            />
            <Route
              path="history"
              element={
                <Restricted page="history">
                  <HistoryView />
                </Restricted>
              }
            />
            <Route
              path="settings"
              element={
                <Restricted page="settings">
                  <Settings />
                </Restricted>
              }
            />
            <Route path="*" element={<Heading title="Page not found" />} />
          </Route>
        </Routes>
      </HashRouter>
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button
            className="icon-button"
            aria-label="Dismiss message"
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </Workspace.Provider>
  );
}
