export default function LivLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`liv-logo ${compact ? "compact" : ""}`}
      aria-label="LIV Oasis"
    >
      <span className="liv-logo-mark">L</span>
      <span className="liv-logo-copy">
        <strong>LIV</strong>
        <small>Oasis</small>
      </span>
    </div>
  );
}
