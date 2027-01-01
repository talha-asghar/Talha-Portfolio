import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Newspaper } from 'lucide-react';
import { useLargeScreen } from '../effects/ArchGallery';
import { prefersReducedMotion } from '../effects/useEffectLoop';

/** The newspaper edition is its own chunk: visitors who never open it never download it. */
const load = () => import('./FoldEdition');
const FrontPage = lazy(() => load().then((m) => ({ default: m.FrontPage })));
const StoryPage = lazy(() => load().then((m) => ({ default: m.StoryPage })));

const KEY = 'newspaper-edition';

interface FoldModeValue {
  /** True while the site is set as a newspaper. Always false below 1024px. */
  on: boolean;
  setOn: (on: boolean) => void;
}

const FoldModeContext = createContext<FoldModeValue>({ on: false, setOn: () => {} });
// eslint-disable-next-line react-refresh/only-export-components
export const useFoldMode = () => useContext(FoldModeContext);

const ease = [0.65, 0, 0.35, 1] as const;

export function FoldModeProvider({ children }: { children: ReactNode }) {
  const large = useLargeScreen();
  const [chosen, setChosen] = useState(() => {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
  });
  /** The edition a folding sheet is on its way to, while the change is under way. */
  const [going, setGoing] = useState<boolean | null>(null);

  const setOn = useCallback((next: boolean) => {
    const apply = () => {
      try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* private browsing: the choice lasts for this visit */ }
      setChosen(next);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    if (prefersReducedMotion()) { apply(); return; }
    setGoing(next);
    // swap the page underneath once the sheet covers it and the edition has arrived
    const closed = new Promise((r) => setTimeout(r, 620));
    Promise.all([closed, next ? load() : null])
      .then(apply, () => { /* the edition could not be fetched: stay where we are */ })
      .then(() => setTimeout(() => setGoing(null), 160));
  }, []);

  const on = chosen && large;
  const value = useMemo(() => ({ on, setOn }), [on, setOn]);

  return (
    <FoldModeContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {going !== null && (
          <motion.div key="sheet" className="fixed inset-0 z-[9990] [perspective:1800px]" aria-hidden exit={{ opacity: 1 }} transition={{ duration: 0.6 }}>
            {[0, 1].map((half) => (
              <motion.div
                key={half}
                initial={{ rotateX: half ? 92 : -92 }}
                animate={{ rotateX: 0 }}
                exit={{ rotateX: half ? 92 : -92 }}
                transition={{ duration: 0.58, ease }}
                className={`absolute inset-x-0 h-[50.1%] overflow-hidden bg-[#222426] text-[#e6e1d6] ${half ? 'bottom-0 origin-bottom' : 'top-0 origin-top'}`}
              >
                <span className={`absolute inset-x-0 flex h-[100vh] items-center justify-center font-serif text-[13vw] leading-none tracking-[-0.03em] ${half ? 'bottom-0' : 'top-0'}`}>Talha Asghar</span>
                <span className={`absolute inset-x-0 h-24 from-black/45 to-transparent ${half ? 'top-0 bg-gradient-to-b' : 'bottom-0 bg-gradient-to-t'}`} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </FoldModeContext.Provider>
  );
}

/** Shows `children`, or the newspaper version of the same page when that edition is chosen. */
export function Edition({ page, children }: { page: 'front' | 'story'; children: ReactNode }) {
  const { on } = useFoldMode();
  if (!on) return <>{children}</>;
  return <Suspense fallback={<div className="min-h-screen bg-[#222426]" />}>{page === 'front' ? <FrontPage /> : <StoryPage />}</Suspense>;
}

/** Navbar button, for large screens only. */
export function FoldModeButton() {
  const { setOn } = useFoldMode();
  // have the edition ready by the time the sheet has folded over
  useEffect(() => {
    const t = setTimeout(load, 4000);
    return () => clearTimeout(t);
  }, []);
  return (
    <button
      type="button"
      onClick={() => setOn(true)}
      onPointerEnter={load}
      className="hidden h-12 items-center gap-2 whitespace-nowrap rounded-full border border-ink/20 px-4 text-sm font-semibold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white lg:inline-flex"
      aria-label="Read this site as a newspaper"
      title="Read this site as a newspaper"
    >
      <Newspaper className="h-4 w-4" /> <span className="hidden xl:inline">Newspaper</span>
    </button>
  );
}
