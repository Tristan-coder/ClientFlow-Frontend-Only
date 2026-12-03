import Dexie, { liveQuery, type Table } from "dexie";
import type { Data, User } from "../domain/types";
import { seed } from "./seed";
type Row = { id: number; data: Data };
export class Repository {
  private db: Dexie;
  private table: Table<Row, number>;
  constructor(name = "clientflow-v1") {
    this.db = new Dexie(name);
    this.db.version(1).stores({ workspace: "id" });
    this.table = this.db.table("workspace");
  }
  watch(next: (d: Data) => void, error: (e: unknown) => void) {
    let closed = false,
      dispose = () => {};
    void this.read()
      .then(() => {
        if (closed) return;
        const sub = liveQuery(() => this.table.get(1)).subscribe({
          next: (row) => {
            if (row) next(row.data);
            else error(Error("Workspace was removed. Reload to start again."));
          },
          error,
        });
        dispose = () => sub.unsubscribe();
      })
      .catch((e) => {
        if (!closed) error(e);
      });
    return {
      unsubscribe: () => {
        closed = true;
        dispose();
      },
    };
  }
  async read() {
    const row = await this.table.get(1);
    if (row) return row.data;
    return this.db.transaction("rw", this.table, async () => {
      const existing = await this.table.get(1);
      if (existing) return existing.data;
      const data = seed();
      await this.table.add({ id: 1, data });
      return data;
    });
  }
  async change<T>(actor: string, command: (d: Data, u: User) => T): Promise<T> {
    await this.read();
    return this.db.transaction("rw", this.table, async () => {
      const row = await this.table.get(1);
      if (!row) throw Error("Workspace unavailable.");
      const user = row.data.users.find((x) => x.id === actor && x.active);
      if (!user) throw Error("This demo account is inactive.");
      const result = command(row.data, user);
      await this.table.put(row);
      return result;
    });
  }
  async reset(actor: string) {
    return this.change(actor, (d, u) => {
      if (u.role !== "Admin") throw Error("Only the admin can reset data.");
      Object.assign(d, seed());
    });
  }
  close() {
    this.db.close();
  }
  async delete() {
    await this.db.delete();
  }
}
