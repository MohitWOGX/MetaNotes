import styles from "./workspace-loader.module.css";

export default function WorkspaceLoader({
  label = "Opening your workspace",
  variant = "workspace",
}: {
  label?: string;
  variant?: "workspace" | "compact" | "page";
}) {
  return (
    <div className={`${styles.loader} ${styles[variant]}`} role="status">
      <div className={styles.scene} aria-hidden="true">
        <div className={styles.halo} />
        <div className={styles.stack}>
          <span className={`${styles.sheet} ${styles.bottom}`} />
          <span className={`${styles.sheet} ${styles.middle}`} />
          <span className={`${styles.sheet} ${styles.top}`}>
            <span className={styles.etching} />
          </span>
        </div>
      </div>
      <span className={styles.label}>{label}</span>
    </div>
  );
}
