import { useState } from "react";
import { Plus } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useWorkspace } from "../app/context";
import { archive, saveCompany, saveContact } from "../domain/relationships";
import {
  canSee,
  digits,
  getStage,
  getUser,
  money,
  optionsFor,
  owned,
  scope,
} from "../domain/rules";
import type { Company, Contact, Ref } from "../domain/types";
import { Timelines } from "../components/records";
import {
  Back,
  Badge,
  Empty,
  Form,
  Heading,
  Modal,
  Option,
  Panel,
  Records,
  type Field,
} from "../components/ui";
import { StageBadge } from "./Deals";
type Kind = "contacts" | "companies";
function CustomerForm({
  type,
  close,
  item,
}: {
  type: Kind;
  close: () => void;
  item?: Contact | Company;
}) {
  const { d, u, change } = useWorkspace(),
    isContact = type === "contacts",
    c = item && "email" in item ? item : undefined,
    m = item && "industry" in item ? item : undefined;
  const companies = optionsFor(d, u, "companies", true);
  if (c?.companyId && !companies.some((x) => x[0] === c.companyId))
    companies.push([
      c.companyId,
      d.companies.find((x) => x.id === c.companyId)?.name || "Archived company",
    ]);
  const fields: Field[] = [
    {
      name: "name",
      label: isContact ? "Full name" : "Company name",
      value: item?.name,
      required: true,
    },
    ...(isContact
      ? [
          { name: "email", label: "Email", type: "email", value: c?.email },
          { name: "phone", label: "Phone", type: "tel", value: c?.phone },
          {
            name: "companyId",
            label: "Company",
            options: companies,
            value: c?.companyId,
          },
        ]
      : [
          { name: "industry", label: "Industry", value: m?.industry },
          { name: "website", label: "Website", type: "url", value: m?.website },
          { name: "address", label: "Address", value: m?.address },
        ]),
    {
      name: "allowDuplicate",
      label: "I reviewed the possible duplicate and want a separate record",
      type: "checkbox",
    },
  ];
  return (
    <Modal
      title={(item ? "Edit " : "New ") + (isContact ? "contact" : "company")}
      onClose={close}
    >
      <Form
        fields={fields}
        onCancel={close}
        onSave={async (f) => {
          await change(
            (d, u) =>
              isContact
                ? saveContact(d, u, f, item?.id)
                : saveCompany(d, u, f, item?.id),
            "Customer record saved",
          );
          close();
        }}
      />
    </Modal>
  );
}
export function Customers({ type }: { type: Kind }) {
  const { d, u } = useWorkspace(),
    [modal, setModal] = useState(false),
    [state, setState] = useState("active");
  const isContact = type === "contacts",
    rows = (d[type] as (Contact | Company)[]).filter(
      (x) =>
        canSee(d, u, { type, id: x.id }) &&
        (state === "all" || x.active === (state === "active")),
    );
  return (
    <>
      <Heading
        title={isContact ? "Contacts" : "Companies"}
        subtitle={
          isContact
            ? "Customer relationships and their sales history."
            : "Accounts, company contacts and related opportunities."
        }
      >
        <button className="button primary" onClick={() => setModal(true)}>
          <Plus size={16} /> New {isContact ? "contact" : "company"}
        </button>
      </Heading>
      <Records
        rows={rows}
        filter={
          <Option
            label="Status"
            value={state}
            onChange={setState}
            options={[
              ["active", "Active"],
              ["archived", "Archived"],
              ["all", "All records"],
            ]}
          />
        }
        columns={[
          {
            label: isContact ? "Contact" : "Company",
            value: (x) => x.name,
            render: (x) => (
              <Link className="record-link" to={"/" + type + "/" + x.id}>
                {x.name}
              </Link>
            ),
          },
          {
            label: isContact ? "Email or phone" : "Industry",
            value: (x) =>
              "email" in x
                ? x.email + " " + x.phone + " " + digits(x.phone)
                : x.industry,
            render: (x) =>
              "email" in x ? x.email || x.phone : x.industry || "—",
          },
          {
            label: isContact ? "Company" : "Location",
            value: (x) =>
              "companyId" in x
                ? d.companies.find((c) => c.id === x.companyId)?.name || "—"
                : x.address || "—",
          },
          { label: "Owner", value: (x) => getUser(d, x.ownerId)?.name || "—" },
          {
            label: "Status",
            value: (x) => (x.active ? "Active" : "Archived"),
            render: (x) => (
              <Badge tone={x.active ? "green" : "gray"}>
                {x.active ? "Active" : "Archived"}
              </Badge>
            ),
          },
        ]}
      />
      {modal && <CustomerForm type={type} close={() => setModal(false)} />}
    </>
  );
}
export function Customer({ type }: { type: Kind }) {
  const { d, u, change, tell } = useWorkspace(),
    { id } = useParams(),
    [edit, setEdit] = useState(false);
  const x = d[type].find((x) => x.id === id),
    ref: Ref = { type, id: id || "" };
  if (!x || !canSee(d, u, ref))
    return (
      <Heading
        title="Customer record unavailable"
        subtitle="This record does not exist or is not in your workspace."
      />
    );
  const dealRows = scope(d, u, d.deals).filter((y) =>
    type === "contacts" ? y.contactIds.includes(x.id) : y.companyId === x.id,
  );
  const contacts =
    type === "companies"
      ? d.contacts.filter(
          (c) =>
            c.companyId === x.id &&
            canSee(d, u, { type: "contacts", id: c.id }),
        )
      : [];
  const leadRows = scope(d, u, d.leads).filter((l) =>
    type === "contacts" ? l.contactId === x.id : l.companyId === x.id,
  );
  const related: Ref[] = [
    ...dealRows.map((y) => ({ type: "deals" as const, id: y.id })),
    ...contacts.map((y) => ({ type: "contacts" as const, id: y.id })),
    ...leadRows.map((y) => ({ type: "leads" as const, id: y.id })),
  ];
  return (
    <>
      <Back to={"/" + type}>
        {type === "contacts" ? "Contacts" : "Companies"}
      </Back>
      <Heading
        title={x.name}
        subtitle={type === "contacts" ? "Customer profile" : "Company profile"}
      >
        {owned(d, u, x.ownerId) && (
          <>
            <button
              className="button secondary"
              onClick={() => {
                if (
                  window.confirm(
                    (x.active ? "Archive" : "Restore") +
                      " this record? Historical opportunities will remain.",
                  )
                )
                  void change(
                    (d, u) => archive(d, u, ref),
                    x.active ? "Record archived" : "Record restored",
                  ).catch((e) => tell(e.message));
              }}
            >
              {x.active ? "Archive" : "Restore"}
            </button>
            <button className="button primary" onClick={() => setEdit(true)}>
              Edit profile
            </button>
          </>
        )}
      </Heading>
      <Panel
        title="Account information"
        action={
          <Badge tone={x.active ? "green" : "gray"}>
            {x.active ? "Active" : "Archived"}
          </Badge>
        }
      >
        <dl className="facts">
          {"email" in x ? (
            <>
              <div>
                <dt>Email</dt>
                <dd>{x.email || "—"}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{x.phone || "—"}</dd>
              </div>
              <div>
                <dt>Company</dt>
                <dd>
                  {x.companyId &&
                  canSee(d, u, { type: "companies", id: x.companyId }) ? (
                    <Link to={"/companies/" + x.companyId}>
                      {d.companies.find((c) => c.id === x.companyId)?.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </>
          ) : (
            <>
              <div>
                <dt>Industry</dt>
                <dd>{x.industry || "—"}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{x.address || "—"}</dd>
              </div>
              <div>
                <dt>Website</dt>
                <dd>
                  {x.website ? (
                    <a href={x.website} target="_blank" rel="noreferrer">
                      {x.website}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </>
          )}
          <div>
            <dt>Record owner</dt>
            <dd>{getUser(d, x.ownerId)?.name}</dd>
          </div>
        </dl>
      </Panel>
      <div className="detail-grid">
        <Panel title="Related opportunities">
          {dealRows.length ? (
            <ul className="simple-list">
              {dealRows.map((y) => (
                <li key={y.id}>
                  <Link to={"/deals/" + y.id}>{y.title}</Link>
                  <span>{money(y.amount)}</span>
                  <StageBadge stage={getStage(d, y.stageId)} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No linked opportunities" />
          )}
        </Panel>
        <Panel
          title={
            type === "companies" ? "Company contacts" : "Original inquiries"
          }
        >
          {(type === "companies" ? contacts : leadRows).length ? (
            <ul className="simple-list">
              {(type === "companies" ? contacts : leadRows).map((c) => (
                <li key={c.id}>
                  <Link
                    to={
                      (type === "companies" ? "/contacts/" : "/leads/") + c.id
                    }
                  >
                    {c.name}
                  </Link>
                  <span>{c.email || c.phone}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No linked records" />
          )}
        </Panel>
      </div>
      <Timelines refRecord={ref} related={related} />
      {edit && (
        <CustomerForm type={type} item={x} close={() => setEdit(false)} />
      )}
    </>
  );
}
