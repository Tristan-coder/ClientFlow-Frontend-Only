import { CalendarDays, History, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useWorkspace } from "../app/context";
import {
  activityTypes,
  canSee,
  day,
  elapsed,
  getUser,
  optionsFor,
  owned,
  recordName,
} from "../domain/rules";
import { completeActivity, saveActivity } from "../domain/relationships";
import type { Activity, Event, Ref } from "../domain/types";
import { Badge, Empty, Form, Modal, Panel, type Field } from "./ui";
export const kinds = [
  ["leads", "Lead"],
  ["contacts", "Contact"],
  ["companies", "Company"],
  ["deals", "Deal"],
] as const;
export const refPath = (r: Ref) => "/" + r.type + "/" + r.id;
export const displayDate = (s: string) =>
  s
    ? new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(s))
    : "—";
export function ActivityDialog({
  close,
  fixed,
  item,
}: {
  close: () => void;
  fixed?: Ref;
  item?: Activity;
}) {
  const { d, u, change } = useWorkspace();
  const [entity, setEntity] = useState<Ref["type"]>(
    fixed?.type || item?.ref.type || "deals",
  );
  const fields: Field[] = [
    {
      name: "title",
      label: "Activity title",
      value: item?.title,
      required: true,
    },
    {
      name: "type",
      label: "Activity type",
      options: activityTypes.map((x) => [x, x]),
      value: item?.type || "Follow-up Task",
      required: true,
    },
    {
      name: "date",
      label: "Due or interaction date",
      type: "date",
      value: item?.date || day(),
      required: true,
    },
    ...(!fixed
      ? [
          {
            name: "entityId",
            label: "Related record",
            options: optionsFor(d, u, entity),
            value: item?.ref.type === entity ? item.ref.id : "",
            required: true,
          },
        ]
      : []),
    {
      name: "notes",
      label: "Summary or notes",
      type: "textarea",
      value: item?.notes,
    },
    ...(!item
      ? [
          {
            name: "logged",
            label: "Log a completed interaction instead of scheduling a task",
            type: "checkbox",
          },
        ]
      : []),
  ];
  return (
    <Modal title={item ? "Edit activity" : "Add activity"} onClose={close}>
      {!fixed && (
        <label className="standalone">
          Record type
          <select
            value={entity}
            onChange={(e) => setEntity(e.target.value as Ref["type"])}
          >
            {kinds.map(([x, l]) => (
              <option key={x} value={x}>
                {l}
              </option>
            ))}
          </select>
        </label>
      )}
      <Form
        fields={fields}
        onCancel={close}
        submit={item ? "Save activity" : "Add activity"}
        onSave={async (f) => {
          await change(
            (d, u) =>
              saveActivity(
                d,
                u,
                { ...f, entityType: entity, entityId: fixed?.id || f.entityId },
                item?.id,
              ),
            "Activity saved",
          );
          close();
        }}
      />
    </Modal>
  );
}
export const activityStatus = (a: Activity) =>
  a.logged
    ? "Logged"
    : a.completedAt
      ? "Completed"
      : elapsed(a)
        ? "Overdue"
        : "Pending";
export function ActivityRows({
  items,
  links = false,
}: {
  items: Activity[];
  links?: boolean;
}) {
  const { d, u, change, tell } = useWorkspace(),
    [edit, setEdit] = useState<Activity>();
  if (!items.length)
    return (
      <Empty
        title="No activities here"
        detail="Schedule a follow-up or log an interaction."
      />
    );
  return (
    <>
      <ul className="activity-list">
        {items.map((a) => (
          <li key={a.id}>
            <span className="soft-icon">
              <CalendarDays size={16} />
            </span>
            <div className="grow">
              <strong>{a.title}</strong>
              <p>
                {a.type} · {displayDate(a.date)} · {getUser(d, a.ownerId)?.name}
                {links && (
                  <>
                    {" "}
                    · <Link to={refPath(a.ref)}>{recordName(d, a.ref)}</Link>
                  </>
                )}
              </p>
              {a.notes && <p className="note">{a.notes}</p>}
              {a.completedAt && <p>Completed {displayDate(a.completedAt)}</p>}
              {a.updatedAt !== a.createdAt && !a.completedAt && (
                <p>Edited {displayDate(a.updatedAt)}</p>
              )}
            </div>
            <div className="row-controls">
              <Badge
                tone={elapsed(a) ? "red" : a.completedAt ? "green" : "gray"}
              >
                {activityStatus(a)}
              </Badge>
              {owned(d, u, a.ownerId) && !a.completedAt && (
                <button className="text-button" onClick={() => setEdit(a)}>
                  {a.logged ? "Edit" : "Reschedule"}
                </button>
              )}
              {!a.logged && !a.completedAt && owned(d, u, a.ownerId) && (
                <button
                  className="text-button"
                  onClick={() =>
                    void change(
                      (d, u) => completeActivity(d, u, a.id),
                      "Activity completed",
                    ).catch((e) => tell(e.message))
                  }
                >
                  Complete
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {edit && <ActivityDialog item={edit} close={() => setEdit(undefined)} />}
    </>
  );
}
export function EventRows({
  items,
  links = false,
}: {
  items: Event[];
  links?: boolean;
}) {
  const { d } = useWorkspace();
  if (!items.length)
    return (
      <Empty
        title="No history yet"
        detail="Changes to this record will appear here."
      />
    );
  return (
    <ul className="activity-list">
      {items.map((e) => (
        <li key={e.id}>
          <span className="soft-icon">
            <History size={16} />
          </span>
          <div className="grow">
            <strong>{e.label}</strong>
            <p>
              {getUser(d, e.actorId)?.name || "Workspace"} ·{" "}
              {displayDate(e.createdAt)}
              {links && (
                <>
                  {" "}
                  · <Link to={refPath(e.ref)}>{recordName(d, e.ref)}</Link>
                </>
              )}
            </p>
            {(e.from || e.to) && (
              <p>
                {[e.from, e.to]
                  .filter(Boolean)
                  .map((x) => getUser(d, x!)?.name || x)
                  .join(" → ")}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
export function Timelines({
  refRecord,
  related = [],
}: {
  refRecord: Ref;
  related?: Ref[];
}) {
  const { d, u } = useWorkspace(),
    [open, setOpen] = useState(false);
  const linked = (r: Ref) =>
    (r.type === refRecord.type && r.id === refRecord.id) ||
    related.some((x) => x.id === r.id && x.type === r.type);
  const activities = d.activities
    .filter(
      (a) =>
        linked(a.ref) &&
        (owned(d, u, a.ownerId) || (a.logged && canSee(d, u, a.ref))),
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    );
  const history = d.events
    .filter((e) => linked(e.ref))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="detail-grid">
      <Panel
        title="Customer activity"
        action={
          <button className="button secondary" onClick={() => setOpen(true)}>
            <Plus size={15} /> Add activity
          </button>
        }
      >
        <ActivityRows items={activities} links={related.length > 0} />
      </Panel>
      <Panel title="Record history">
        <EventRows items={history} />
      </Panel>
      {open && (
        <ActivityDialog fixed={refRecord} close={() => setOpen(false)} />
      )}
    </div>
  );
}
