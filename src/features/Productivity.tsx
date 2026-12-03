import { useState } from "react";
import { Bell, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { useWorkspace } from "../app/context";
import { activityTypes, day, elapsed, scope } from "../domain/rules";
import {
  ActivityDialog,
  ActivityRows,
  activityStatus,
  displayDate,
  refPath,
} from "../components/records";
import { Badge, Empty, Heading, Option, Panel } from "../components/ui";
const options = (s: string[]) => s.map((x) => [x, x] as const);
export function Activities() {
  const { d, u } = useWorkspace(),
    [modal, setModal] = useState(false),
    [status, setStatus] = useState("Pending"),
    [type, setType] = useState(""),
    [q, setQ] = useState("");
  const items = scope(d, u, d.activities)
    .filter(
      (x) =>
        (!status ||
          activityStatus(x) === status ||
          (status === "Pending" && elapsed(x))) &&
        (!type || type === x.type) &&
        [x.title, x.notes].some((s) =>
          s.toLowerCase().includes(q.toLowerCase().trim()),
        ),
    )
    .sort((a, b) =>
      status === "Pending" || status === "Overdue"
        ? a.date.localeCompare(b.date)
        : b.date.localeCompare(a.date),
    );
  const [limit, setLimit] = useState(20);
  return (
    <>
      <Heading
        title="Activities"
        subtitle="Schedule follow-ups, keep notes and log customer interactions."
      >
        <button className="button primary" onClick={() => setModal(true)}>
          <Plus size={17} /> Add activity
        </button>
      </Heading>
      <section className="panel">
        <div className="filters">
          <label className="selector">
            Search
            <input
              type="search"
              value={q}
              placeholder="Search activities…"
              onChange={(e) => {
                setQ(e.target.value);
                setLimit(20);
              }}
            />
          </label>
          <Option
            label="Status"
            value={status}
            onChange={(s) => {
              setStatus(s);
              setLimit(20);
            }}
            options={options(["Pending", "Overdue", "Completed", "Logged"])}
            all="Any status"
          />
          <Option
            label="Type"
            value={type}
            onChange={(s) => {
              setType(s);
              setLimit(20);
            }}
            options={options(activityTypes)}
            all="Any type"
          />
        </div>
        <ActivityRows items={items.slice(0, limit)} links />
        <div className="pager">
          <span>
            {Math.min(limit, items.length)} of {items.length}
          </span>
          {items.length > limit && (
            <button
              className="button secondary"
              onClick={() => setLimit(limit + 20)}
            >
              Show more
            </button>
          )}
        </div>
      </section>
      {modal && <ActivityDialog close={() => setModal(false)} />}
    </>
  );
}
function monthStart(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
export function Calendar() {
  const { d, u } = useWorkspace(),
    [month, setMonth] = useState(() => monthStart(new Date(), 0)),
    [selected, setSelected] = useState(day()),
    [open, setOpen] = useState(false);
  const rows = scope(d, u, d.activities).filter((x) => !x.logged);
  const dateCells = Array.from(
    { length: 42 },
    (_, i) =>
      new Date(month.getFullYear(), month.getMonth(), 1 - month.getDay() + i),
  );
  return (
    <>
      <Heading
        title="Calendar"
        subtitle="See scheduled calls, meetings and tasks by day."
      >
        <button className="button primary" onClick={() => setOpen(true)}>
          <Plus size={17} /> Add activity
        </button>
      </Heading>
      <Panel
        title={new Intl.DateTimeFormat("en-PH", {
          month: "long",
          year: "numeric",
        }).format(month)}
        action={
          <div className="actions">
            <button
              className="icon-button"
              aria-label="Previous month"
              onClick={() => setMonth(monthStart(month, -1))}
            >
              <ChevronLeft size={19} />
            </button>
            <button
              className="text-button"
              onClick={() => {
                setMonth(monthStart(new Date(), 0));
                setSelected(day());
              }}
            >
              Today
            </button>
            <button
              className="icon-button"
              aria-label="Next month"
              onClick={() => setMonth(monthStart(month, 1))}
            >
              <ChevronRight size={19} />
            </button>
          </div>
        }
      >
        <div className="calendar">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((x) => (
            <span key={x}>{x}</span>
          ))}
          {dateCells.map((x) => {
            const date = day(x),
              count = rows.filter((a) => a.date === date).length;
            return (
              <button
                key={date}
                aria-label={
                  displayDate(date) +
                  (count ? ", " + count + " activities" : "")
                }
                className={
                  (date === selected ? "selected " : "") +
                  (x.getMonth() !== month.getMonth() ? "dim" : "")
                }
                onClick={() => setSelected(date)}
              >
                {x.getDate()}
                {count > 0 && <small>{count}</small>}
              </button>
            );
          })}
        </div>
      </Panel>
      <div className="stack">
        <Panel title={displayDate(selected)}>
          <ActivityRows items={rows.filter((x) => x.date === selected)} links />
        </Panel>
      </div>
      {open && <ActivityDialog close={() => setOpen(false)} />}
    </>
  );
}
export function Notifications() {
  const { d, u } = useWorkspace(),
    items = scope(d, u, d.activities)
      .filter((x) => !x.completedAt && !x.logged && x.date <= day())
      .sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <Heading
        title="Notifications"
        subtitle="Upcoming action for today and tasks already overdue. Notifications update while the app is open."
      />
      <Panel title="Follow-up reminders">
        {items.length ? (
          <ul className="simple-list queue">
            {items.map((x) => (
              <li key={x.id}>
                <span className="soft-icon">
                  <Bell size={16} />
                </span>
                <div className="grow">
                  <Link to={refPath(x.ref)}>{x.title}</Link>
                  <small>{displayDate(x.date)}</small>
                </div>
                <Badge tone={elapsed(x) ? "red" : "blue"}>
                  {elapsed(x) ? "Overdue" : "Due today"}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            title="No reminders"
            detail="No open activities are due yet."
          />
        )}
      </Panel>
    </>
  );
}
