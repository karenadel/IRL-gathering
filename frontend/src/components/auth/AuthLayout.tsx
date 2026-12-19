import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import Logo from '../../shared/components/Logo';
import '../../styles/auth.css';

export type AuthMode = 'login' | 'signup';
export interface AuthPromo {
  title: string;
  body: string;
  cta?: { label: string; to: string; state?: unknown };
}
interface Scene { mode: AuthMode; promo: AuthPromo }

const SceneContext = createContext<(scene: Scene) => void>(() => {});
const PromoContentContext = createContext<HTMLDivElement | null>(null);

/** Keep page-owned actions live while displaying them outside the glass card. */
export function AuthPromoContent({ children }: { children: ReactNode }) {
  const target = useContext(PromoContentContext);
  return target ? createPortal(children, target) : null;
}

/** Rendered by each auth page: tells the shared layout which side/photo focus/promo to use. */
export function AuthScene({ mode, promo }: Scene) {
  const register = useContext(SceneContext);
  useLayoutEffect(() => {
    register({ mode, promo });
    // Registered by value: promo is recreated on each page render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [register, mode, promo.title, promo.body, promo.cta?.label, promo.cta?.to]);
  return null;
}

export default function AuthLayout() {
  const { pathname } = useLocation();
  const [mode, setMode] = useState<AuthMode>('login');
  const [promos, setPromos] = useState<Partial<Record<AuthMode, AuthPromo>>>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [promoTarget, setPromoTarget] = useState<HTMLDivElement | null>(null);

  const register = useCallback((s: Scene) => {
    setMode(s.mode);
    setPromos((p) => ({ ...p, [s.mode]: s.promo }));
  }, []);

  // Keep --auth-h (card height) in sync with the current page content (+68px = 2 x 34px padding)
  useLayoutEffect(() => {
    const el = contentRef.current;
    const root = rootRef.current;
    if (!el || !root) return;
    const set = () => root.style.setProperty('--auth-h', `${el.offsetHeight + 68}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pathname]);

  return (
    <SceneContext.Provider value={register}>
      <PromoContentContext.Provider value={promoTarget}>
      <div className="auth-root" data-mode={mode} ref={rootRef}>
        <div className="auth-bg" aria-hidden="true"><div className="auth-bg-img" /></div>
        <Link className="auth-brand" to="/" aria-label="IRL landing page"><Logo tone="light" /></Link>
        <main className="auth-stage">
          {(['login', 'signup'] as const).map((m) => {
            const p = promos[m];
            return (
              <section key={m} className={`auth-promo auth-promo--${m}`} aria-hidden={mode !== m}>
                {p && (
                  <>
                    <h2>{p.title}</h2>
                    {p.body && <p>{p.body}</p>}
                    {p.cta && (
                      <Link
                        className="auth-pill"
                        to={p.cta.to}
                        state={p.cta.state}
                        tabIndex={mode === m ? 0 : -1}
                      >
                        {p.cta.label}
                      </Link>
                    )}
                    {mode === m && <div ref={setPromoTarget} />}
                  </>
                )}
              </section>
            );
          })}
          <div className="auth-glass">
            <div className="auth-stack">
              <div className="auth-content" ref={contentRef} key={pathname}><Outlet /></div>
            </div>
          </div>
        </main>
      </div>
      </PromoContentContext.Provider>
    </SceneContext.Provider>
  );
}
