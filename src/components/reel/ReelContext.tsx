import { createContext, lazy, Suspense, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Play } from 'lucide-react';

// its own chunk: nothing of the reel is downloaded before someone asks for it
const load = () => import('./PortfolioReelModal');
const PortfolioReelModal = lazy(load);

const ReelContext = createContext<{ open: boolean; openReel: () => void } | undefined>(undefined);

export function ReelProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openReel = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ open, openReel }), [open, openReel]);
  return (
    <ReelContext.Provider value={value}>
      {children}
      <Suspense fallback={null}>
        <AnimatePresence>{open && <PortfolioReelModal key="reel" onClose={close} />}</AnimatePresence>
      </Suspense>
    </ReelContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useReel() {
  const ctx = useContext(ReelContext);
  if (!ctx) throw new Error('useReel must be used within ReelProvider');
  return ctx;
}

/** Opens the showcase reel. Style it with the site's own button classes. */
export function ReelButton({ className = 'btn-glass', children = 'Watch reel' }: { className?: string; children?: ReactNode }) {
  const { openReel } = useReel();
  return (
    <button type="button" onClick={openReel} onPointerEnter={load} onFocus={load} aria-haspopup="dialog" className={className}>
      <Play className="h-3.5 w-3.5 fill-current" aria-hidden /> {children}
    </button>
  );
}
