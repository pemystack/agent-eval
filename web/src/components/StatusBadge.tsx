import styles from "./StatusBadge.module.css";

const variants: Record<string, string> = {
  pending: styles.pending ?? "",
  running: styles.running ?? "",
  completed: styles.completed ?? "",
  failed: styles.failed ?? "",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`${styles.badge} ${variants[status] ?? ""}`}>
      {status}
    </span>
  );
}
