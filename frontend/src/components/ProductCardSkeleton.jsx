export default function ProductCardSkeleton() {
  return (
    <div className="product-card" aria-hidden="true">
      <div className="product-media-wrap skeleton-box" style={{ borderRadius: 0 }} />
      <div className="product-body">
        <div className="d-flex justify-content-between mb-2">
          <div className="skeleton-box" style={{ width: '32%', height: '12px' }} />
          <div className="skeleton-box" style={{ width: '28%', height: '12px' }} />
        </div>
        <div className="skeleton-box mb-2" style={{ width: '92%', height: '16px' }} />
        <div className="skeleton-box mb-3" style={{ width: '68%', height: '16px' }} />
        <div className="skeleton-box mb-3" style={{ width: '48%', height: '13px' }} />
        <div className="d-flex gap-2 mt-auto mb-3">
          <div className="skeleton-box" style={{ width: '42%', height: '22px' }} />
          <div className="skeleton-box" style={{ width: '28%', height: '16px' }} />
        </div>
        <div className="skeleton-box" style={{ width: '100%', height: '40px', borderRadius: '8px' }} />
      </div>
    </div>
  );
}
