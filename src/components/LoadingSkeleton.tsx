interface LoadingSkeletonProps {
  cards?: number;
  label?: string;
}

export function LoadingSkeleton({ cards = 3, label = 'Loading content...' }: LoadingSkeletonProps) {
  return (
    <div className="loading-region" role="status" aria-live="polite" aria-label={label}>
      <div className="skeleton skeleton-heading" />
      <div className="skeleton skeleton-subheading" />
      <div className="skeleton-grid">
        {Array.from({ length: cards }, (_, index) => (
          <div key={index} className="skeleton skeleton-card" />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
