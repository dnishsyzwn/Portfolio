import styles from "./Wordmark.module.css";

/* Stacked DNISH / DEV wordmark with a square full stop.
   Set in the hero's display face; colour follows currentColor and size
   follows font-size, so it adapts to wherever it's placed. */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`${styles.wordmark} ${className}`} role="img" aria-label="DnishDev">
      <span aria-hidden="true">Dnish</span>
      <span aria-hidden="true">
        Dev<span className={styles.dot} />
      </span>
    </span>
  );
}
