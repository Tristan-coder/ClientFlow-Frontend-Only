import {
  elapsed,
  getStage,
  openDeals,
  owned,
  percentage,
  total,
  weighted,
  within,
} from "./rules";
import type { Data, User } from "./types";
export function measure(
  d: Data,
  u: User,
  { agent = "", from = "", to = "", stage = "" } = {},
) {
  const include = (owner: string) =>
    owned(d, u, owner) && (!agent || owner === agent);
  const all = d.deals.filter(
    (x) => include(x.ownerId) && (!stage || x.stageId === stage),
  );
  const open = openDeals(d, all).filter(
    (x) => (!from && !to) || within(x.close, from, to),
  );
  const won = all.filter(
    (x) =>
      getStage(d, x.stageId)?.type === "won" && within(x.closedOn, from, to),
  );
  const lost = all.filter(
    (x) =>
      getStage(d, x.stageId)?.type === "lost" && within(x.closedOn, from, to),
  );
  const leads = d.leads.filter(
    (x) => include(x.ownerId) && within(x.createdAt, from, to),
  );
  const activities = d.activities.filter(
    (x) => include(x.ownerId) && within(x.date, from, to),
  );
  const pending = activities.filter((x) => !x.logged && !x.completedAt);
  return {
    leads,
    open,
    won,
    lost,
    pending,
    activities,
    overdue: pending.filter((x) => elapsed(x)),
    forecast: open.reduce((n, x) => n + weighted(d, x), 0),
    pipeline: total(open),
    booked: total(won),
    conversion: percentage(
      leads.filter((x) => x.status === "Converted").length,
      leads.length,
    ),
  };
}
