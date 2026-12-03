import { useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useWorkspace } from "../app/context";
import {
  required,
  assignable,
  canSee,
  money,
  percentage,
} from "../domain/rules";
import { measure } from "../domain/metrics";
import { stageAction } from "../domain/deals";
import { saveUser } from "../domain/relationships";
import type { Stage, User } from "../domain/types";
import { EventRows } from "../components/records";
import {
  Badge,
  Empty,
  Form,
  Heading,
  Modal,
  Option,
  Panel,
  Records,
} from "../components/ui";
function counts(keys: string[]) {
  const result: Record<string, number> = Object.create(null);
  for (const key of keys) result[key] = (result[key] || 0) + 1;
  return result;
}
export function Reports() {
  const { d, u } = useWorkspace(),
    [agent, setAgent] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [stage, setStage] = useState("");
  const filters = { agent, from, to, stage },
    m = measure(d, u, filters),
    sales = assignable(d, u).filter((x) => !agent || x.id === agent);
  const losses = Object.entries(
    counts(m.lost.map((x) => x.lossReason || "Unspecified")),
  )
    .map(([reason, list]) => [reason, list] as const)
    .sort((a, b) => b[1] - a[1]);
  const sourceRows = Object.entries(counts(m.leads.map((x) => x.source)))
    .map(([name, rows]) => [name, rows] as const)
    .sort((a, b) => b[1] - a[1]);
  return (
    <>
      <Heading
        title="Reports & analytics"
        subtitle={
          u.role === "Admin"
            ? "Monitor sales performance across the organization."
            : "Review pipeline, follow-ups and sales results for your team."
        }
      />
      <div className="panel filters">
        <Option
          label="Agent"
          value={agent}
          onChange={setAgent}
          options={assignable(d, u).map((x) => [x.id, x.name])}
          all="All agents"
        />
        <Option
          label="Deal stage"
          value={stage}
          onChange={setStage}
          options={d.stages.map((x) => [x.id, x.name])}
          all="All stages"
        />
        <label className="selector">
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="selector">
          To
          <input
            type="date"
            min={from || undefined}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <button
          className="button secondary"
          onClick={() => {
            setAgent("");
            setStage("");
            setFrom("");
            setTo("");
          }}
        >
          Clear filters
        </button>
      </div>
      {from && to && from > to ? (
        <p className="form-error" role="alert">
          The end date must be on or after the start date.
        </p>
      ) : (
        <>
          <div className="metric-grid report-metrics">
            {[
              [
                "Open pipeline",
                money(m.pipeline),
                m.open.length + " open deals",
              ],
              [
                "Weighted forecast",
                money(m.forecast),
                "Open value × stage probability",
              ],
              [
                "Booked sales",
                money(m.booked),
                m.won.length + " won deals · not payments",
              ],
              [
                "Lead conversion",
                m.conversion + "%",
                m.leads.length + " leads created in this cohort",
              ],
            ].map(([key, val, hint]) => (
              <div key={key} className="metric">
                <span>{key}</span>
                <strong>{val}</strong>
                <small>{hint}</small>
              </div>
            ))}
          </div>
          <div className="detail-grid">
            <Panel title="Lead sources">
              {sourceRows.length ? (
                <ul className="simple-list">
                  {sourceRows.map(([key, n]) => (
                    <li key={key}>
                      <strong>{key}</strong>
                      <span>{n} leads</span>
                      <Badge tone="blue">
                        {percentage(n, m.leads.length)}%
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="No leads in this range" />
              )}
            </Panel>
            <Panel title="Lost opportunities by reason">
              {losses.length ? (
                <ul className="simple-list">
                  {losses.map(([key, n]) => (
                    <li key={key}>
                      <strong>{key}</strong>
                      <Badge tone="red">{n}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="No lost deals in this range" />
              )}
            </Panel>
          </div>
          <div className="stack">
            <Panel title="Agent performance">
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Agent",
                        "Open deals",
                        "Booked sales",
                        "Overdue",
                        "Lead conversion",
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sales.map((x) => {
                      const a = measure(d, u, { ...filters, agent: x.id });
                      return (
                        <tr key={x.id}>
                          <td>
                            <strong>{x.name}</strong>
                          </td>
                          <td>{a.open.length}</td>
                          <td>{money(a.booked)}</td>
                          <td>{a.overdue.length}</td>
                          <td>{a.conversion}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <footer className="panel-footer">
                Dates use expected close for open deals, outcome date for closed
                deals, inquiry creation for conversion, and due date for
                follow-ups. Stage filters affect deals only.
              </footer>
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
export function Team() {
  const { d, u, change } = useWorkspace(),
    [edit, setEdit] = useState<User | "new">();
  const old = edit === "new" ? undefined : edit;
  const rows = d.users.filter((x) => u.role === "Admin" || x.team === u.team);
  return (
    <>
      <Heading
        title="Team management"
        subtitle="Manage demo accounts, workload and ownership."
      >
        <button className="button primary" onClick={() => setEdit("new")}>
          <Plus size={16} /> Add agent
        </button>
      </Heading>
      <Records
        rows={rows}
        columns={[
          {
            label: "Member",
            value: (x) => x.name + " " + x.email,
            render: (x) => (
              <div className="record-link">
                <strong>{x.name}</strong>
                <small>{x.email}</small>
              </div>
            ),
          },
          { label: "Role", value: (x) => x.role },
          { label: "Team", value: (x) => x.team || "All teams" },
          {
            label: "Status",
            value: (x) => (x.active ? "Active" : "Inactive"),
            render: (x) => (
              <Badge tone={x.active ? "green" : "gray"}>
                {x.active ? "Active" : "Inactive"}
              </Badge>
            ),
          },
          {
            label: "Open workload",
            value: (x) => measure(d, u, { agent: x.id }).open.length,
          },
          {
            label: "Action",
            value: () => "",
            render: (x) =>
              x.role !== "Admin" &&
              (u.role === "Admin" || x.role === "Agent") ? (
                <button className="text-button" onClick={() => setEdit(x)}>
                  Edit member
                </button>
              ) : (
                <span>—</span>
              ),
          },
        ]}
      />
      {edit && (
        <Modal
          title={old ? "Edit team member" : "Add sales agent"}
          onClose={() => setEdit(undefined)}
        >
          <Form
            fields={[
              {
                name: "name",
                label: "Full name",
                value: old?.name,
                required: true,
              },
              {
                name: "email",
                label: "Email",
                type: "email",
                value: old?.email,
                required: true,
              },
              ...(u.role === "Admin"
                ? [
                    {
                      name: "team",
                      label: "Team",
                      options: [
                        ["Growth", "Growth"],
                        ["Enterprise", "Enterprise"],
                      ] as const,
                      value: old?.team,
                      required: true,
                    },
                  ]
                : []),
              {
                name: "active",
                label: "Active demo account",
                type: "checkbox",
                value: old?.active === false ? "" : "yes",
                help: "Transfer open leads and deals and finish pending activities before deactivation.",
              },
            ]}
            onCancel={() => setEdit(undefined)}
            onSave={async (f) => {
              await change(
                (d, u) => saveUser(d, u, f, old?.id),
                "Team member saved",
              );
              setEdit(undefined);
            }}
          />
        </Modal>
      )}
    </>
  );
}
export function History() {
  const { d, u } = useWorkspace(),
    [kind, setKind] = useState(""),
    [limit, setLimit] = useState(25);
  const items = d.events
    .filter((e) => canSee(d, u, e.ref) && (!kind || e.kind === kind))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <Heading
        title="Activity history"
        subtitle="Review conversion, ownership and pipeline changes in your scope."
      />
      <Panel
        title="Record audit"
        action={
          <Option
            label="Event"
            options={[
              "stage",
              "assignment",
              "conversion",
              "status",
              "archive",
            ].map((x) => [x, x])}
            value={kind}
            onChange={(x) => {
              setKind(x);
              setLimit(25);
            }}
            all="All events"
          />
        }
      >
        <EventRows items={items.slice(0, limit)} links />
        {items.length > limit && (
          <div className="pager">
            <button
              className="button secondary"
              onClick={() => setLimit(limit + 25)}
            >
              Show more
            </button>
          </div>
        )}
      </Panel>
    </>
  );
}
export function Settings() {
  const { d, change, reset, tell } = useWorkspace(),
    [edit, setEdit] = useState<Stage | "new">(),
    [remove, setRemove] = useState<Stage>(),
    [confirm, setConfirm] = useState(false);
  const open = d.stages.filter((x) => x.type === "open"),
    chosen = edit === "new" ? undefined : edit;
  return (
    <>
      <Heading
        title="Settings"
        subtitle="Configure your workspace and how sales opportunities move through the pipeline."
      />
      <Panel title="Workspace preferences">
        <Form
          fields={[
            {
              name: "workspace",
              label: "Workspace name",
              value: d.workspace,
              required: true,
            },
          ]}
          onSave={(f) =>
            change((d, u) => {
              if (u.role !== "Admin") throw Error("Restricted");
              d.workspace = required(f.workspace, "Workspace name");
            }, "Workspace updated")
          }
        />
      </Panel>
      <div className="stack">
        <Panel
          title="Pipeline stages"
          action={
            <button className="button secondary" onClick={() => setEdit("new")}>
              <Plus size={16} /> Add stage
            </button>
          }
        >
          <ul className="simple-list stage-list">
            {d.stages.map((s) => (
              <li key={s.id}>
                <span className="dot" style={{ background: s.color }} />
                <div className="grow">
                  <strong>{s.name}</strong>
                  <small>
                    {s.probability}% probability ·{" "}
                    {d.deals.filter((x) => x.stageId === s.id).length} deals
                  </small>
                </div>
                {s.type === "open" ? (
                  <div className="row-controls">
                    <button
                      className="icon-button"
                      title="Move up"
                      aria-label={"Move " + s.name + " up"}
                      disabled={open[0]?.id === s.id}
                      onClick={() =>
                        void change((d, u) =>
                          stageAction(d, u, s.id, { action: "up" }),
                        ).catch((e) => tell(e.message))
                      }
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      className="icon-button"
                      title="Move down"
                      aria-label={"Move " + s.name + " down"}
                      disabled={open.at(-1)?.id === s.id}
                      onClick={() =>
                        void change((d, u) =>
                          stageAction(d, u, s.id, { action: "down" }),
                        ).catch((e) => tell(e.message))
                      }
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button className="text-button" onClick={() => setEdit(s)}>
                      Edit
                    </button>
                    <button
                      className="text-button"
                      disabled={open.length < 2}
                      onClick={() => setRemove(s)}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <Badge>Fixed outcome</Badge>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <div className="stack">
        <Panel title="Demo data">
          <p className="panel-footer">
            Reset replaces all CRM records in this browser with fictional data.
            It cannot be undone.
          </p>
          <div className="panel-padding">
            <button className="button danger" onClick={() => setConfirm(true)}>
              Reset demo data
            </button>
          </div>
        </Panel>
      </div>
      {confirm && (
        <Modal
          title="Replace local demo data?"
          onClose={() => setConfirm(false)}
        >
          <Form
            fields={[
              {
                name: "verify",
                label: "Type RESET to confirm",
                required: true,
              },
            ]}
            submit="Replace local data"
            onCancel={() => setConfirm(false)}
            onSave={async (f) => {
              if (f.verify !== "RESET") throw Error("Type RESET exactly.");
              await reset();
              setConfirm(false);
            }}
          />
        </Modal>
      )}
      {edit && (
        <Modal
          title={chosen ? "Edit pipeline stage" : "New pipeline stage"}
          onClose={() => setEdit(undefined)}
        >
          <Form
            fields={[
              {
                name: "name",
                label: "Stage name",
                value: chosen?.name,
                required: true,
              },
              {
                name: "probability",
                label: "Probability (0–100%)",
                value: String(chosen?.probability ?? 0),
                required: true,
              },
            ]}
            onCancel={() => setEdit(undefined)}
            onSave={async (f) => {
              await change(
                (d, u) => stageAction(d, u, chosen?.id || "", f),
                "Pipeline updated",
              );
              setEdit(undefined);
            }}
          />
        </Modal>
      )}
      {remove && (
        <Modal
          title={"Remove " + remove.name}
          onClose={() => setRemove(undefined)}
        >
          <p className="dialog-copy">
            Historical entries are preserved. Move existing deals to another
            open stage.
          </p>
          <Form
            fields={[
              {
                name: "target",
                label: "Move current deals to",
                options: open
                  .filter((s) => s.id !== remove.id)
                  .map((s) => [s.id, s.name]),
                required: d.deals.some((x) => x.stageId === remove.id),
              },
            ]}
            submit="Remove stage"
            onCancel={() => setRemove(undefined)}
            onSave={async (f) => {
              await change(
                (d, u) =>
                  stageAction(d, u, remove.id, { ...f, action: "delete" }),
                "Stage removed",
              );
              setRemove(undefined);
            }}
          />
        </Modal>
      )}
    </>
  );
}
