import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowUpRight, Plus } from "lucide-react";
import { useWorkspace } from "../app/context";
import { assignLead, convertLead, qualify, saveLead } from "../domain/leads";
import {
  assignable,
  dayOffset,
  digits,
  getUser,
  leadStatuses,
  money,
  optionsFor,
  scope,
  services,
  sources,
} from "../domain/rules";
import type { Lead } from "../domain/types";
import { displayDate, Timelines } from "../components/records";
import {
  Badge,
  Back,
  ButtonLink,
  Form,
  Heading,
  Modal,
  Option,
  Panel,
  Records,
  type Field,
} from "../components/ui";
const opts = (x: ReadonlyArray<string>) => x.map((k) => [k, k] as const);
export const LeadBadge = ({ value }: { value: string }) => (
  <Badge
    tone={
      value === "Qualified" || value === "Converted"
        ? "green"
        : value === "Contacted"
          ? "blue"
          : value === "Unqualified"
            ? "red"
            : "gray"
    }
  >
    {value}
  </Badge>
);
export function Leads() {
  const { d, u } = useWorkspace(),
    [status, setStatus] = useState(""),
    [owner, setOwner] = useState("");
  const rows = scope(d, u, d.leads).filter(
    (l) => (!status || l.status === status) && (!owner || l.ownerId === owner),
  );
  return (
    <>
      <Heading
        title="Leads"
        subtitle="Capture, assign and qualify new customer inquiries."
      >
        <ButtonLink to="/leads/new">
          <Plus size={16} /> New lead
        </ButtonLink>
      </Heading>
      <Records
        rows={rows}
        placeholder="Search leads…"
        filter={
          <>
            <Option
              label="Status"
              value={status}
              onChange={setStatus}
              options={opts(leadStatuses)}
              all="All statuses"
            />
            {u.role !== "Agent" && (
              <Option
                label="Owner"
                value={owner}
                onChange={setOwner}
                options={assignable(d, u).map((x) => [x.id, x.name])}
                all="All owners"
              />
            )}
          </>
        }
        columns={[
          {
            label: "Lead",
            value: (l) =>
              l.name + " " + l.email + " " + l.phone + " " + digits(l.phone),
            render: (l) => (
              <Link className="record-link" to={"/leads/" + l.id}>
                <strong>{l.name}</strong>
                <small>{l.email || l.phone}</small>
              </Link>
            ),
          },
          {
            label: "Status",
            value: (l) => l.status,
            render: (l) => <LeadBadge value={l.status} />,
          },
          { label: "Service", value: (l) => l.service },
          { label: "Source", value: (l) => l.source },
          {
            label: "Owner",
            value: (l) => getUser(d, l.ownerId)?.name || "Unassigned",
          },
          {
            label: "Created",
            value: (l) => l.createdAt,
            render: (l) => displayDate(l.createdAt),
          },
        ]}
      />
    </>
  );
}
export function LeadForm({ item, close }: { item?: Lead; close?: () => void }) {
  const { d, u, change } = useWorkspace(),
    navigate = useNavigate();
  const fields: Field[] = [
    { name: "name", label: "Full name", value: item?.name, required: true },
    { name: "company", label: "Company", value: item?.company },
    { name: "email", label: "Email", type: "email", value: item?.email },
    {
      name: "phone",
      label: "Phone",
      type: "tel",
      value: item?.phone,
      help: "Enter at least one contact method.",
    },
    {
      name: "source",
      label: "Lead source",
      options: opts(sources),
      value: item?.source,
      required: true,
    },
    {
      name: "service",
      label: "Interested service",
      options: opts(services),
      value: item?.service,
      required: true,
    },
    ...(!item && u.role !== "Agent"
      ? [
          {
            name: "ownerId",
            label: "Owner",
            options: assignable(d, u).map((x) => [x.id, x.name] as const),
            required: true,
          },
        ]
      : []),
    {
      name: "budget",
      label: "Estimated budget (₱)",
      type: "money",
      value: item?.budget ? String(item.budget / 100) : "",
    },
    { name: "timeline", label: "Timeline", value: item?.timeline },
    {
      name: "notes",
      label: "Inquiry or qualification notes",
      type: "textarea",
      value: item?.notes,
    },
    {
      name: "allowDuplicate",
      label:
        "I reviewed a possible matching record and want a separate inquiry",
      type: "checkbox",
    },
  ];
  const form = (
    <Form
      fields={fields}
      submit={item ? "Save changes" : "Create lead"}
      onCancel={close || (() => navigate("/leads"))}
      onSave={async (f) => {
        const r = await change(
          (d, u) => saveLead(d, u, f, item?.id),
          item ? "Lead updated" : "Lead created",
        );
        if (close) close();
        else navigate("/leads/" + r.id);
      }}
    />
  );
  return item && close ? (
    <Modal title="Edit inquiry" onClose={close}>
      {form}
    </Modal>
  ) : (
    <>
      <Back to="/leads">Leads</Back>
      <Heading
        title="Register a new inquiry"
        subtitle="New inquiries do not create a deal until you convert a qualified lead."
      />
      <section className="panel form-panel">{form}</section>
    </>
  );
}
export function LeadDetail() {
  const { id } = useParams(),
    { d, u, change } = useWorkspace(),
    navigate = useNavigate(),
    [panel, setPanel] = useState("");
  const x = scope(d, u, d.leads).find((l) => l.id === id);
  if (!x)
    return (
      <Heading
        title="Lead unavailable"
        subtitle="This record does not exist or is not in your workspace."
      />
    );
  const close = () => setPanel(""),
    ref = { type: "leads" as const, id: x.id },
    locked = x.status === "Converted";
  const qualification: Field[] = [
    {
      name: "status",
      label: "Status",
      required: true,
      value: x.status,
      options: opts(leadStatuses.filter((x) => x !== "Converted")),
    },
    {
      name: "budget",
      label: "Budget (₱)",
      type: "money",
      value: x.budget ? String(x.budget / 100) : "",
    },
    { name: "timeline", label: "Timeline", value: x.timeline },
    { name: "reason", label: "Reason if unqualified", value: x.reason },
    {
      name: "notes",
      label: "Qualification notes",
      type: "textarea",
      value: x.notes,
      help: "Required when qualifying a lead.",
    },
  ];
  const conversion: Field[] = [
    {
      name: "contactId",
      label: "Reuse a contact (optional)",
      options: optionsFor(d, u, "contacts", true),
      help: "An exact active contact match is reused automatically when unique.",
    },
    {
      name: "companyId",
      label: "Reuse a company (optional)",
      options: optionsFor(d, u, "companies", true),
    },
    { name: "companyName", label: "Or create a company", value: x.company },
    {
      name: "createDeal",
      label: "Create an initial deal",
      type: "checkbox",
      value: "yes",
    },
    {
      name: "title",
      label: "Deal title",
      value: x.service + " · " + (x.company || x.name),
    },
    {
      name: "amount",
      label: "Deal amount (₱)",
      type: "money",
      value: String(x.budget / 100),
    },
    {
      name: "close",
      label: "Expected close date",
      type: "date",
      value: dayOffset(16),
    },
  ];
  return (
    <>
      <Back to="/leads">Leads</Back>
      <Heading title={x.name} subtitle={x.company || "Customer inquiry"}>
        {!locked && (
          <>
            <button
              className="button secondary"
              onClick={() => setPanel("edit")}
            >
              Edit
            </button>
            {u.role !== "Agent" && (
              <button
                className="button secondary"
                onClick={() => setPanel("assign")}
              >
                Assign owner
              </button>
            )}
            <button
              className={
                "button " + (x.status === "Qualified" ? "secondary" : "primary")
              }
              onClick={() => setPanel("status")}
            >
              Update qualification
            </button>
            {x.status === "Qualified" && (
              <button
                className="button primary"
                onClick={() => setPanel("convert")}
              >
                Convert lead <ArrowUpRight size={15} />
              </button>
            )}
          </>
        )}
      </Heading>
      <Panel title="Inquiry overview" action={<LeadBadge value={x.status} />}>
        <dl className="facts">
          <div>
            <dt>Contact</dt>
            <dd>{[x.email, x.phone].filter(Boolean).join(" · ")}</dd>
          </div>
          <div>
            <dt>Owner</dt>
            <dd>{getUser(d, x.ownerId)?.name}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{x.source}</dd>
          </div>
          <div>
            <dt>Service</dt>
            <dd>{x.service}</dd>
          </div>
          <div>
            <dt>Budget</dt>
            <dd>{x.budget ? money(x.budget) : "Not set"}</dd>
          </div>
          <div>
            <dt>Timeline</dt>
            <dd>{x.timeline || "Not set"}</dd>
          </div>
        </dl>
        {x.notes && <p className="note box">{x.notes}</p>}
        {x.reason && <p className="note box">Reason: {x.reason}</p>}
        {locked && (
          <div className="related">
            {x.contactId && (
              <Link to={"/contacts/" + x.contactId}>Open contact</Link>
            )}
            {x.companyId && (
              <Link to={"/companies/" + x.companyId}>Open company</Link>
            )}
            {x.dealId && <Link to={"/deals/" + x.dealId}>Open deal</Link>}
          </div>
        )}
      </Panel>
      <Timelines refRecord={ref} />
      {panel === "edit" && <LeadForm item={x} close={close} />}
      {panel === "assign" && (
        <Modal title="Assign owner" onClose={close}>
          <Form
            fields={[
              {
                name: "ownerId",
                label: "Active agent",
                value: x.ownerId,
                options: assignable(d, u).map((x) => [x.id, x.name]),
                required: true,
              },
            ]}
            onCancel={close}
            submit="Assign lead"
            onSave={async (f) => {
              await change(
                (d, u) => assignLead(d, u, x.id, f.ownerId),
                "Assignment saved",
              );
              close();
            }}
          />
        </Modal>
      )}
      {panel === "status" && (
        <Modal title="Update qualification" onClose={close}>
          <Form
            fields={qualification}
            onCancel={close}
            submit="Save qualification"
            onSave={async (f) => {
              await change(
                (d, u) => qualify(d, u, x.id, f),
                "Lead qualification updated",
              );
              close();
            }}
          />
        </Modal>
      )}
      {panel === "convert" && (
        <Modal title="Convert qualified lead" onClose={close}>
          <Form
            fields={conversion}
            onCancel={close}
            submit="Confirm conversion"
            onSave={async (f) => {
              const r = await change(
                (d, u) => convertLead(d, u, x.id, f),
                "Lead converted",
              );
              close();
              navigate(
                r.dealId ? "/deals/" + r.dealId : "/contacts/" + r.contactId,
              );
            }}
          />
        </Modal>
      )}
    </>
  );
}
