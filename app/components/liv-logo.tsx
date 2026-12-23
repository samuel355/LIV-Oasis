export default function LivLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`liv-logo ${compact ? "compact" : ""}`}
      aria-label="LIV Oasis"
    >
      <img
        className="liv-logo-image"
        src="/brand/liv-oasis-logo.png"
        alt="LIV Oasis"
      />
    </div>
  );
}
