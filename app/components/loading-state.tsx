type LoadingStateProps = {
  label?: string;
  compact?: boolean;
};

export default function LoadingState({
  label = "Loading",
  compact = false,
}: LoadingStateProps) {
  return (
    <div
      className={`loading-state${compact ? " loading-state-compact" : ""}`}
      role="status"
      aria-live="polite"
    >
      <span className="loading-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>{label}</span>
    </div>
  );
}
