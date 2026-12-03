import { createContext, useContext } from "react";
import type { Data, User } from "../domain/types";
export type Context = {
  d: Data;
  u: User;
  change: <T>(fn: (d: Data, u: User) => T, message?: string) => Promise<T>;
  tell: (message: string) => void;
  select: (id: string) => void;
  reset: () => Promise<void>;
};
export const Workspace = createContext<Context | null>(null);
export function useWorkspace() {
  const c = useContext(Workspace);
  if (!c) throw Error("Workspace is missing");
  return c;
}
