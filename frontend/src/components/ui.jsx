// Small shared building blocks: buttons, cards and loading, empty and error states.
import { Link } from "react-router-dom";

export function Button({ variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-primary text-white hover:brightness-110",
    soft: "bg-app text-ink hover:brightness-95",
    quiet: "text-ink hover:bg-ink/8",
    danger: "bg-card text-low ring-1 ring-low hover:bg-low hover:text-white",
  }[variant];
  return (
    <button
      type="button"
      className={`cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  );
}

// A round button with an icon. The label is required, because an icon alone is not clear to everyone.
export function IconButton({ label, active = false, className = "", ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${active ? "bg-primary text-white" : "text-ink hover:bg-ink/8"} ${className}`}
      {...props}
    />
  );
}

export function Card({ className = "", ...props }) {
  return <section className={`rounded-card bg-card p-5 shadow-soft ${className}`} {...props} />;
}

export function Loading({ children }) {
  return (
    <p role="status" className="flex items-center gap-3 py-2">
      <span aria-hidden="true" className="size-5 shrink-0 animate-spin rounded-full border-3 border-primary border-t-transparent" />
      {children}
    </p>
  );
}

export function ErrorMessage({ children, onRetry }) {
  if (!children) return null;
  return (
    <div role="alert" className="my-2 flex flex-wrap items-center gap-3 rounded-2xl bg-card px-4 py-3 text-low shadow-soft">
      <span className="flex-1">{children}</span>
      {onRetry && <Button variant="danger" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function NeedDocument() {
  return (
    <Card>
      <p className="mb-4">Upload a document on the Chat page first.</p>
      <Link to="/chat" className="inline-block rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white">Go to Chat</Link>
    </Card>
  );
}
