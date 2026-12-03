import { useState } from "react";
import { ArrowRight, MoveRight, Plus } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useWorkspace } from "../app/context";
import { createDeal, editDeal, transition } from "../domain/deals";
import {
  assignable,
  day,
  dayOffset,
  getStage,
  getUser,
  money,
  optionsFor,
  reasons,
  scope,
  weighted,
} from "../domain/rules";
import type { Deal, Stage } from "../domain/types";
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
export const StageBadge = ({ stage }: { stage?: Stage }) => (
  <Badge
    tone={
      stage?.type === "won" ? "green" : stage?.type === "lost" ? "red" : "blue"
    }
  >
    {stage?.name || "Unknown"}
  </Badge>
);
export function Deals() {
  const { d, u } = useWorkspace(),
    [stage, setStage] = useState(""),
    [owner, setOwner] = useState("");
  return (
    <>
      <Heading
        title="Deals"
        subtitle="Track open opportunities and booked or lost outcomes."
      >
        <ButtonLink to="/pipeline" secondary>
          View pipeline <ArrowRight size={15} />
        </ButtonLink>
        <ButtonLink to="/deals/new">
          <Plus size={16} /> New deal
        </ButtonLink>
      </Heading>
      <Records
        rows={scope(d, u, d.deals).filter(
          (x) =>
            (!stage || x.stageId === stage) && (!owner || x.ownerId === owner),
        )}
        placeholder="Search opportunities…"
        filter={
          <>
            <Option
              label="Stage"
              value={stage}
              onChange={setStage}
              options={d.stages.map((s) => [s.id, s.name])}
              all="All stages"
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
            label: "Opportunity",
            value: (x) => x.title,
            render: (x) => (
              <Link className="record-link" to={"/deals/" + x.id}>
                {x.title}
              </Link>
            ),
          },
          {
            label: "Stage",
            value: (x) => getStage(d, x.stageId)?.name || "",
            render: (x) => <StageBadge stage={getStage(d, x.stageId)} />,
          },
          {
            label: "Amount",
            value: (x) => x.amount,
            render: (x) => money(x.amount),
          },
          { label: "Owner", value: (x) => getUser(d, x.ownerId)?.name || "" },
          {
            label: "Expected close",
            value: (x) => x.close,
            render: (x) => displayDate(x.close),
          },
        ]}
      />
    </>
  );
}
export function DealForm({ item, close }: { item?: Deal; close?: () => void }) {
  const { d, u, change } = useWorkspace(),
    nav = useNavigate();
  const available = (type: "contacts" | "companies", keep: string[]) => {
    const choices = optionsFor(d, u, type, true);
    return [
      ...choices,
      ...d[type]
        .filter(
          (x) => keep.includes(x.id) && !choices.some((p) => p[0] === x.id),
        )
        .map((x) => [x.id, x.name + " (archived)"] as const),
    ];
  };
  const owners = assignable(d, u).map((x) => [x.id, x.name] as const);
  const old = item && getUser(d, item.ownerId);
  if (old && !owners.some((x) => x[0] === old.id))
    owners.push([old.id, old.name + " (current)"]);
  const fields: Field[] = [
    { name: "title", label: "Deal title", value: item?.title, required: true },
    {
      name: "amount",
      label: "Amount (₱)",
      type: "money",
      value: item ? String(item.amount / 100) : "",
      required: true,
    },
    {
      name: "close",
      label: "Expected close date",
      type: "date",
      value: item?.close || dayOffset(14),
      required: true,
    },
    ...(!item
      ? [
          {
            name: "stageId",
            label: "Open stage",
            options: d.stages
              .filter((s) => s.type === "open")
              .map((s) => [s.id, s.name] as const),
            value: d.stages[0]?.id,
            required: true,
          },
        ]
      : []),
    ...(u.role !== "Agent"
      ? [
          {
            name: "ownerId",
            label: "Owner",
            options: owners,
            value: item?.ownerId,
            required: true,
          },
        ]
      : []),
    {
      name: "companyId",
      label: "Company",
      options: available("companies", [item?.companyId || ""]),
      value: item?.companyId,
    },
    {
      name: "contactIds",
      label: "Related contacts",
      type: "multi",
      options: available("contacts", item?.contactIds || []),
      value: item?.contactIds.join(","),
      help: "Ctrl + click to select more than one. Link at least one contact or a company.",
    },
  ];
  const form = (
    <Form
      fields={fields}
      submit={item ? "Save changes" : "Create deal"}
      onCancel={close || (() => nav("/deals"))}
      onSave={async (f) => {
        if (item) {
          await change((d, u) => editDeal(d, u, item.id, f), "Deal updated");
          close?.();
        } else {
          const x = await change((d, u) => createDeal(d, u, f), "Deal created");
          nav("/deals/" + x.id);
        }
      }}
    />
  );
  return item && close ? (
    <Modal title="Edit opportunity" onClose={close}>
      {form}
    </Modal>
  ) : (
    <>
      <Back to="/deals">Deals</Back>
      <Heading
        title="Create an opportunity"
        subtitle="Set its expected value, owner, close date and customer relationships."
      />
      <section className="panel form-panel">{form}</section>
    </>
  );
}
export function StageDialog({
  deal,
  target,
  close,
}: {
  deal: Deal;
  target?: string;
  close: () => void;
}) {
  const { d, change } = useWorkspace();
  const old = getStage(d, deal.stageId),
    next = getStage(d, target || "");
  const closed = old?.type !== "open";
  const [stage, setStage] = useState(target || deal.stageId);
  const to = getStage(d, stage);
  const fields: Field[] = [
    ...(!target
      ? [
          {
            name: "target",
            label: closed ? "Reopen in stage" : "New stage",
            options: d.stages
              .filter((s) =>
                closed ? s.type === "open" : s.id !== deal.stageId,
              )
              .map((s) => [s.id, s.name] as const),
            required: true,
            value: "",
          },
        ]
      : []),
    ...(to && to.type !== "open" && stage !== deal.stageId
      ? [
          {
            name: "closedOn",
            label: "Outcome date",
            type: "date",
            value: day(),
            required: true,
          },
          ...(to.type === "won"
            ? [
                {
                  name: "amount",
                  label: "Final agreed value (₱)",
                  type: "money",
                  value: String(deal.amount / 100),
                  required: true,
                },
              ]
            : [
                {
                  name: "lossReason",
                  label: "Loss reason",
                  options: reasons.map((x) => [x, x] as const),
                  required: true,
                },
              ]),
          { name: "outcomeNotes", label: "Outcome notes", type: "textarea" },
        ]
      : []),
  ];
  return (
    <Modal
      title={
        closed
          ? "Reopen opportunity"
          : next?.type === "won"
            ? "Confirm Closed Won"
            : next?.type === "lost"
              ? "Confirm Closed Lost"
              : "Change deal stage"
      }
      onClose={close}
    >
      <div
        onChange={(e) => {
          const field = e.target;
          if (field instanceof HTMLSelectElement && field.name === "target")
            setStage(field.value);
        }}
      >
        {to?.type === "won" && stage !== deal.stageId && (
          <p className="dialog-copy">
            This records a booked sale, not a paid invoice.
          </p>
        )}
        <Form
          fields={fields}
          onCancel={close}
          submit={closed ? "Reopen deal" : "Confirm stage change"}
          onSave={async (f) => {
            await change(
              (d, u) =>
                transition(d, u, deal.id, target || f.target, {
                  ...f,
                  reopen: closed ? "yes" : "",
                }),
              "Opportunity stage updated",
            );
            close();
          }}
        />
      </div>
    </Modal>
  );
}
export function DealDetail() {
  const { d, u } = useWorkspace(),
    { id } = useParams(),
    [dialog, setDialog] = useState("");
  const x = scope(d, u, d.deals).find((x) => x.id === id);
  if (!x)
    return (
      <Heading
        title="Deal unavailable"
        subtitle="This record does not exist or is not in your workspace."
      />
    );
  const stage = getStage(d, x.stageId),
    ref = { type: "deals" as const, id: x.id };
  return (
    <>
      <Back to="/deals">Deals</Back>
      <Heading
        title={x.title}
        subtitle={getUser(d, x.ownerId)?.name + " · Sales opportunity"}
      >
        {stage?.type === "open" && (
          <button
            className="button secondary"
            onClick={() => setDialog("edit")}
          >
            Edit deal
          </button>
        )}
        <button className="button primary" onClick={() => setDialog("stage")}>
          <MoveRight size={16} />{" "}
          {stage?.type === "open" ? "Change stage" : "Reopen deal"}
        </button>
      </Heading>
      <Panel title="Opportunity overview" action={<StageBadge stage={stage} />}>
        <dl className="facts">
          <div>
            <dt>
              {stage?.type === "won" ? "Final booked value" : "Deal value"}
            </dt>
            <dd>{money(x.amount)}</dd>
          </div>
          <div>
            <dt>Open forecast</dt>
            <dd>
              {stage?.type === "open" ? money(weighted(d, x)) : "Not included"}
            </dd>
          </div>
          <div>
            <dt>Expected close</dt>
            <dd>{displayDate(x.close)}</dd>
          </div>
          <div>
            <dt>Outcome date</dt>
            <dd>{displayDate(x.closedOn)}</dd>
          </div>
          <div>
            <dt>Company</dt>
            <dd>
              {x.companyId ? (
                <Link to={"/companies/" + x.companyId}>
                  {d.companies.find((c) => c.id === x.companyId)?.name}
                </Link>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt>Contacts</dt>
            <dd>
              {x.contactIds.map((id) => (
                <Link key={id} to={"/contacts/" + id}>
                  {d.contacts.find((c) => c.id === id)?.name}
                </Link>
              ))}
            </dd>
          </div>
        </dl>
        {x.lossReason && <p className="box">Loss reason: {x.lossReason}</p>}
        {x.outcomeNotes && <p className="box">{x.outcomeNotes}</p>}
        {x.leadId && (
          <div className="related">
            <Link to={"/leads/" + x.leadId}>View original inquiry</Link>
          </div>
        )}
      </Panel>
      <Timelines
        refRecord={ref}
        related={x.leadId ? [{ type: "leads", id: x.leadId }] : []}
      />
      {dialog === "edit" && <DealForm item={x} close={() => setDialog("")} />}
      {dialog === "stage" && (
        <StageDialog deal={x} close={() => setDialog("")} />
      )}
    </>
  );
}
