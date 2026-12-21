import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useMemoSpaceStore } from '../../stores/useMemoSpaceStore';

export function ToastContainer() {
  const toasts = useMemoSpaceStore((s) => s.toasts);
  const dismissToast = useMemoSpaceStore((s) => s.dismissToast);
  const animationsEnabled = useMemoSpaceStore((s) => s.settings.animationsEnabled);

  return (
    <div
      className="pointer-events-none fixed bottom-5 left-1/2 z-[9999] flex -translate-x-1/2 flex-col items-center gap-2"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const icon =
            toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-[var(--ms-accent)] shrink-0" />
            );

          return (
            <motion.div
              key={toast.id}
              layout
              initial={animationsEnabled ? { opacity: 0, y: 18, scale: 0.96 } : { opacity: 0 }}
              animate={animationsEnabled ? { opacity: 1, y: 0, scale: 1 } : { opacity: 1 }}
              exit={animationsEnabled ? { opacity: 0, y: 12, scale: 0.96 } : { opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white/95 px-4 py-2.5 text-sm text-slate-900 shadow-lg shadow-slate-900/12 backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/95 dark:text-zinc-100 dark:shadow-black/50"
            >
              {icon}
              <span className="font-medium">{toast.message}</span>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    dismissToast(toast.id);
                  }}
                  className="btn-primary ml-1 rounded-md px-2.5 py-1 text-xs font-semibold transition active:scale-95"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
