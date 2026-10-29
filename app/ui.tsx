import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";
import s from "./page.module.css";
import { ChevronDown } from "lucide-react";

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={s.selectControl}>
      <select {...props} />
      <ChevronDown className={s.selectChevron} aria-hidden="true" />
    </span>
  );
}
export function GlassPanel(props: HTMLAttributes<HTMLElement>) {
  return (
    <section {...props} className={`${s.card} ${props.className ?? ""}`} />
  );
}
export function MetricCard({
  label,
  value,
  note,
  icon,
}: {
  label: ReactNode;
  value: ReactNode;
  note: ReactNode;
  icon: ReactNode;
}) {
  return (
    <article className={`${s.card} ${s.metricCard}`}>
      <span className={s.metricIcon}>{icon}</span>
      <div>
        <p className={s.metricLabel}>{label}</p>
        <strong className={s.metric}>{value}</strong>
        <small className={s.metricNote}>{note}</small>
      </div>
    </article>
  );
}
export function Badge({
  kind = "complete",
  children,
}: {
  kind?: "complete" | "increased" | "incomplete";
  children: ReactNode;
}) {
  return (
    <span
      className={
        kind === "incomplete"
          ? s.warning
          : kind === "increased"
            ? s.increase
            : s.badge
      }
    >
      {children}
    </span>
  );
}
export function TableRow({
  selected = false,
  ...props
}: HTMLAttributes<HTMLTableRowElement> & { selected?: boolean }) {
  return <tr {...props} data-selected={selected} />;
}
