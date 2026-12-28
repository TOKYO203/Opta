import type { ReactNode } from "react";
import { Link } from "react-router";

export type AdminActionData = {
  ok?: boolean;
  error?: string;
  message?: string;
};

export function PageHeader({
  eyebrow = "Administration",
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="admin-page-header">
      <div>
        <p className="admin-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {description ? <p className="admin-page-description">{description}</p> : null}
      </div>
      {actions ? <div className="admin-page-actions">{actions}</div> : null}
    </header>
  );
}

export function AdminError({ children }: { children: ReactNode }) {
  return (
    <p className="admin-alert admin-alert-error" role="alert">
      {children}
    </p>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="admin-empty">
      <span className="admin-empty-mark" aria-hidden="true">∅</span>
      <strong>{title}</strong>
      {description ? <p>{description}</p> : null}
    </div>
  );
}

export function StatusBadge({
  value,
  labels,
}: {
  value: string;
  labels: Record<string, string>;
}) {
  return (
    <span className={`admin-badge admin-badge-${value}`}>{labels[value] ?? value}</span>
  );
}

export function ActionFeedback({ data }: { data?: AdminActionData }) {
  if (!data) return null;
  if (data.error) {
    return <AdminError>{data.error}</AdminError>;
  }
  if (data.ok && data.message) {
    return (
      <p className="admin-alert admin-alert-success" role="status">
        {data.message}
      </p>
    );
  }
  return null;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatMga(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  try {
    return `${new Intl.NumberFormat("fr-FR").format(value)} MGA`;
  } catch {
    return `${value} MGA`;
  }
}

export function shortId(value: string | null | undefined): string {
  if (!value) return "—";
  return value.length > 8 ? value.slice(0, 8) : value;
}

export function matchesText(values: Array<string | null | undefined>, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  return values.some((value) => (value ?? "").toLowerCase().includes(needle));
}

export function FilterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="admin-text-link" to={to}>
      {children}
    </Link>
  );
}
