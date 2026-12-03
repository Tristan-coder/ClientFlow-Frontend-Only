import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Inbox,
  Search,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { Fields } from "../domain/types";
export const Heading = ({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) => (
  <header className="heading">
    <div>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
    {children && <div className="actions">{children}</div>}
  </header>
);
export const Panel = ({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <section className="panel">
    <header>
      <h2>{title}</h2>
      {action}
    </header>
    {children}
  </section>
);
export const Empty = ({
  title = "Nothing to show",
  detail = "Try different filters or create the first record.",
}: {
  title?: string;
  detail?: string;
}) => (
  <div className="empty">
    <Inbox size={24} />
    <strong>{title}</strong>
    <span>{detail}</span>
  </div>
);
export const Badge = ({
  children,
  tone = "gray",
}: {
  children: ReactNode;
  tone?: string;
}) => <span className={"badge " + tone}>{children}</span>;
export const ButtonLink = ({
  to,
  children,
  secondary = false,
}: {
  to: string;
  children: ReactNode;
  secondary?: boolean;
}) => (
  <Link className={"button " + (secondary ? "secondary" : "primary")} to={to}>
    {children}
  </Link>
);
export const Back = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link className="back" to={to}>
    <ArrowLeft size={15} />
    {children}
  </Link>
);
export const Option = ({
  name,
  label,
  options,
  value,
  onChange,
  all,
}: {
  name?: string;
  label: string;
  options: ReadonlyArray<readonly [string, string]>;
  value: string;
  onChange: (v: string) => void;
  all?: string;
}) => (
  <label className="selector">
    {label}
    <select
      aria-label={label}
      {...(name ? { name } : {})}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {all && <option value="">{all}</option>}
      {options.map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  </label>
);
export type Field = {
  name: string;
  label: string;
  type?: string;
  value?: string;
  options?: ReadonlyArray<readonly [string, string]>;
  placeholder?: string;
  required?: boolean;
  help?: string;
};
export function Form({
  fields,
  onSave,
  onCancel,
  submit = "Save changes",
  children,
}: {
  fields: Field[];
  onSave: (f: Fields) => Promise<unknown>;
  onCancel?: () => void;
  submit?: string;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false);
  const cancel = () => {
    if (!dirty || window.confirm("Discard your unsaved changes?")) onCancel?.();
  };
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const internal = (e: MouseEvent) => {
      const target =
        e.target instanceof Element ? e.target.closest('a[href^="#/"]') : null;
      if (
        target &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.shiftKey &&
        !window.confirm("Discard your unsaved changes?")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", internal, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", internal, true);
    };
  }, [dirty]);
  useEffect(() => {
    if (onCancel)
      ref.current?.closest("dialog")?.addEventListener("cancel", prevent);
    function prevent(e: Event) {
      e.preventDefault();
      cancel();
    }
    const d = ref.current?.closest("dialog");
    return () => d?.removeEventListener("cancel", prevent);
  });
  return (
    <form
      ref={ref}
      className="form"
      onChange={() => setDirty(true)}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        try {
          const f: Fields = {};
          for (const [k, v] of new FormData(e.currentTarget)) {
            if (typeof v === "string") f[k] = f[k] ? f[k] + "," + v : v;
          }
          await onSave(f);
          setDirty(false);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Unable to save.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="form-grid">
        {fields.map((f) => (
          <label
            className={
              f.type === "textarea" || f.type === "checkbox" ? "full" : ""
            }
            key={f.name}
          >
            {f.type === "checkbox" ? (
              <span className="check">
                <input
                  name={f.name}
                  type="checkbox"
                  value="yes"
                  defaultChecked={f.value === "yes"}
                />
                {f.label}
              </span>
            ) : (
              <>
                {f.label}
                {f.required && <span className="req"> *</span>}
                {f.options ? (
                  <select
                    name={f.name}
                    required={f.required}
                    multiple={f.type === "multi"}
                    defaultValue={
                      f.type === "multi"
                        ? (f.value || "").split(",").filter(Boolean)
                        : (f.value ?? "")
                    }
                  >
                    {f.type !== "multi" && <option value="">Select…</option>}
                    {f.options.map(([id, name]) => (
                      <option value={id} key={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea
                    name={f.name}
                    defaultValue={f.value}
                    required={f.required}
                    placeholder={f.placeholder}
                    maxLength={4000}
                  />
                ) : (
                  <input
                    name={f.name}
                    type={f.type === "money" ? "text" : f.type || "text"}
                    inputMode={f.type === "money" ? "decimal" : undefined}
                    defaultValue={f.value}
                    required={f.required}
                    placeholder={f.placeholder}
                    maxLength={200}
                  />
                )}
              </>
            )}
            {f.help && <small>{f.help}</small>}
          </label>
        ))}
      </div>
      {children}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <footer>
        {onCancel && (
          <button className="button secondary" type="button" onClick={cancel}>
            Cancel
          </button>
        )}
        <button className="button primary" disabled={busy}>
          {busy ? "Saving…" : submit}
        </button>
      </footer>
    </form>
  );
}
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        if (!e.defaultPrevented) onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        {!onClose ? null : (
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={() => {
              const form = ref.current?.querySelector("form");
              if (form)
                ref.current?.dispatchEvent(
                  new Event("cancel", { cancelable: true }),
                );
              else onClose();
            }}
          >
            <X size={20} />
          </button>
        )}
      </header>
      {children}
    </dialog>
  );
}
export type Column<T> = {
  label: string;
  value: (x: T) => string | number;
  render?: (x: T) => ReactNode;
};
export function Records<T extends { id: string }>({
  rows,
  columns,
  filter,
  placeholder = "Search records…",
}: {
  rows: T[];
  columns: Column<T>[];
  filter?: ReactNode;
  placeholder?: string;
}) {
  const [q, setQ] = useState(""),
    [page, setPage] = useState(0),
    [sort, setSort] = useState<{ i: number; desc: boolean } | null>(null);
  const list = useMemo(() => {
    const x = rows.filter((r) =>
      columns.some((c) =>
        String(c.value(r)).toLowerCase().includes(q.toLowerCase().trim()),
      ),
    );
    if (sort) {
      const c = columns[sort.i];
      x.sort((a, b) => {
        const av = c.value(a),
          bv = c.value(b);
        return (
          (typeof av === "number" && typeof bv === "number"
            ? av - bv
            : String(av).localeCompare(String(bv))) * (sort.desc ? -1 : 1)
        );
      });
    }
    return x;
  }, [rows, columns, q, sort]);
  const size = 10,
    total = Math.max(1, Math.ceil(list.length / size)),
    p = Math.min(page, total - 1);
  return (
    <section className="panel records">
      <div className="filters">
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search records"
            placeholder={placeholder}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
          />
        </label>
        {filter}
      </div>
      {list.length ? (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map((c, i) => (
                    <th
                      key={c.label}
                      aria-sort={
                        sort?.i === i
                          ? sort.desc
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                    >
                      <button
                        onClick={() => {
                          setPage(0);
                          setSort({ i, desc: sort?.i === i && !sort.desc });
                        }}
                      >
                        {c.label}
                        {sort?.i === i &&
                          (sort.desc ? (
                            <ArrowDown size={13} />
                          ) : (
                            <ArrowUp size={13} />
                          ))}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.slice(p * size, p * size + size).map((x) => (
                  <tr key={x.id}>
                    {columns.map((c) => (
                      <td key={c.label}>
                        {c.render ? c.render(x) : c.value(x)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span>
              {p * size + 1}–{Math.min((p + 1) * size, list.length)} of{" "}
              {list.length}
            </span>
            <button
              className="icon-button"
              disabled={p === 0}
              aria-label="Previous page"
              onClick={() => setPage(p - 1)}
            >
              <ArrowLeft size={17} />
            </button>
            <button
              className="icon-button"
              disabled={p === total - 1}
              aria-label="Next page"
              onClick={() => setPage(p + 1)}
            >
              <ArrowRight size={17} />
            </button>
          </div>
        </>
      ) : (
        <Empty />
      )}
    </section>
  );
}
