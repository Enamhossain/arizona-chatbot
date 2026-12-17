interface LoadingSkeletonProps {
  cards?: number;
  label?: string;
  variant?: 'page' | 'chat';
}

export function LoadingSkeleton({
  cards = 3,
  label = 'Loading content...',
  variant = 'page',
}: LoadingSkeletonProps) {
  if (variant === 'chat') {
    return (
      <div className="skeleton-chat-list" role="status" aria-live="polite" aria-label={label}>
        <div className="skeleton-bubble-row">
          <div className="skeleton skeleton-bubble" style={{ width: '58%' }} />
        </div>
        <div className="skeleton-bubble-row right">
          <div className="skeleton skeleton-bubble" style={{ width: '42%' }} />
        </div>
        <div className="skeleton-bubble-row">
          <div className="skeleton skeleton-bubble" style={{ width: '68%', height: '84px' }} />
        </div>
        <span className="sr-only">{label}</span>
      </div>
    );
  }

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
