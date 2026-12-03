import { useState } from "react";
import {
  useDraggable,
  useDroppable,
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CalendarDays, GripVertical, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { useWorkspace } from "../app/context";
import { transition } from "../domain/deals";
import {
  assignable,
  elapsed,
  getUser,
  money,
  openDeals,
  scope,
  total,
  weighted,
} from "../domain/rules";
import type { Deal, Stage } from "../domain/types";
import { displayDate } from "../components/records";
import { Badge, ButtonLink, Empty, Heading, Option } from "../components/ui";
import { StageDialog } from "./Deals";
function Card({ x }: { x: Deal }) {
  const { d, u } = useWorkspace(),
    [open, setOpen] = useState(false);
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: x.id });
  const overdue = d.activities.some(
    (a) =>
      a.ref.type === "deals" &&
      a.ref.id === x.id &&
      a.ownerId === x.ownerId &&
      elapsed(a),
  );
  return (
    <article
      ref={setNodeRef}
      className={"deal-card" + (isDragging ? " dragging" : "")}
      style={
        transform
          ? {
              transform:
                "translate3d(" + transform.x + "px," + transform.y + "px,0)",
            }
          : undefined
      }
    >
      <div className="card-head">
        <Link to={"/deals/" + x.id}>{x.title}</Link>
        <button
          className="icon-button grip"
          aria-label={"Drag " + x.title}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={16} />
        </button>
      </div>
      <p>
        {d.companies.find((c) => c.id === x.companyId)?.name ||
          d.contacts.find((c) => c.id === x.contactIds[0])?.name ||
          "Customer"}
      </p>
      <b>{money(x.amount)}</b>
      <div className="card-line">
        <CalendarDays size={14} />
        {displayDate(x.close)}
        <small>{getUser(d, x.ownerId)?.name}</small>
      </div>
      <div className="card-line">
        {overdue && <Badge tone="red">Overdue</Badge>}
        <button className="text-button" onClick={() => setOpen(true)}>
          Change stage
        </button>
      </div>
      {open && u.active && (
        <StageDialog deal={x} close={() => setOpen(false)} />
      )}
    </article>
  );
}
function StageColumn({ stage, deals }: { stage: Stage; deals: Deal[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  return (
    <section
      ref={setNodeRef}
      className={"kanban-col" + (isOver ? " is-over" : "")}
    >
      <header>
        <span className="dot" style={{ background: stage.color }} />
        <h2>{stage.name}</h2>
        <Badge>{deals.length}</Badge>
        <small>{stage.probability}%</small>
      </header>
      <p>{money(total(deals))}</p>
      {deals.map((x) => (
        <Card key={x.id} x={x} />
      ))}
      {!deals.length && (
        <Empty title="No deals" detail="Drop an opportunity here." />
      )}
    </section>
  );
}
export function Pipeline() {
  const { d, u, change, tell } = useWorkspace(),
    [owner, setOwner] = useState(""),
    [q, setQ] = useState("");
  const deals = openDeals(d, scope(d, u, d.deals)).filter(
    (x) =>
      (!owner || x.ownerId === owner) &&
      x.title.toLowerCase().includes(q.toLowerCase().trim()),
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 7 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
  );
  return (
    <>
      <Heading
        title="Sales pipeline"
        subtitle="Move opportunities between open stages, or use Change stage to record an outcome."
      >
        <ButtonLink to="/deals/new">
          <Plus size={16} /> New deal
        </ButtonLink>
      </Heading>
      <div className="panel board-top">
        <label>
          Find an opportunity{" "}
          <input
            type="search"
            value={q}
            placeholder="Search pipeline…"
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {u.role !== "Agent" && (
          <Option
            label="Owner"
            value={owner}
            onChange={setOwner}
            options={assignable(d, u).map((x) => [x.id, x.name])}
            all="All owners"
          />
        )}
        <div>
          <span>Open pipeline</span>
          <strong>{money(total(deals))}</strong>
        </div>
        <div>
          <span>Weighted forecast</span>
          <strong>
            {money(deals.reduce((n, x) => n + weighted(d, x), 0))}
          </strong>
        </div>
      </div>
      <DndContext
        sensors={sensors}
        onDragEnd={({ active, over }) => {
          if (
            over &&
            deals.find((x) => x.id === active.id)?.stageId !== over.id
          )
            void change(
              (d, u) => transition(d, u, String(active.id), String(over.id)),
              "Stage updated",
            ).catch((e) => tell(e.message));
        }}
      >
        <div className="kanban">
          {d.stages
            .filter((s) => s.type === "open")
            .map((s) => (
              <StageColumn
                key={s.id}
                stage={s}
                deals={deals.filter((x) => x.stageId === s.id)}
              />
            ))}
        </div>
      </DndContext>
    </>
  );
}
