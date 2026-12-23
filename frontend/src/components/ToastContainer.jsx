import { BsCheckCircleFill, BsHeartFill, BsInfoCircleFill, BsX } from 'react-icons/bs';
import { useStore } from '../context/StoreContext';

export default function ToastContainer() {
  const { toasts, removeToast } = useStore();

  if (toasts.length === 0) return null;

  const getIcon = (type) => {
    if (type === 'wishlist') return <BsHeartFill size={17} className="text-danger flex-shrink-0" />;
    if (type === 'info') return <BsInfoCircleFill size={17} className="text-gold flex-shrink-0" />;
    return <BsCheckCircleFill size={17} className="text-gold flex-shrink-0" />;
  };

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className="luxe-toast">
          {getIcon(toast.type)}
          <div className="flex-grow-1 min-w-0">
            {toast.title && (
              <div className="fw-bold text-charcoal" style={{ fontSize: '0.78rem' }}>
                {toast.title}
              </div>
            )}
            <div className="text-muted-luxe" style={{ fontSize: '0.8rem', lineHeight: 1.4 }}>
              {toast.message}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm p-0 border-0 bg-transparent text-muted-luxe"
            onClick={() => removeToast(toast.id)}
            aria-label="Dismiss notification"
          >
            <BsX size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}
