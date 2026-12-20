import { StoryGenerator } from '@/components/StoryGenerator';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AuthGate } from '@/components/AuthGate';
import { useState, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

// Deferred sign-up: visitors pick their story and preview its plan before
// being asked for an account. The auth wall appears only when they reach the
// paid steps (writing the full text, illustrations, PDF) or arrive via an
// explicit sign-in/sign-up link.
function BookAppInner() {
  const { user, loading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [authRequested, setAuthRequested] = useState(false);
  const modeParam = searchParams.get('mode');
  const showAuth = !loading && !user && (authRequested || modeParam === 'sign-up' || modeParam === 'sign-in');
  const authDialog = useRef<HTMLDialogElement>(null);
  const closeAuth = () => {
    // Close the native dialog before unmounting so focus returns to the
    // button that opened it, whether the parent clicks Back or uses Escape.
    authDialog.current?.close();
    setAuthRequested(false);
    setSearchParams({}, { replace: true });
  };
  useEffect(() => {
    const dialog = authDialog.current;
    if (!showAuth || !dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('#make-account-title')?.focus({ preventScroll: true });
    return () => dialog.close();
  }, [showAuth]);
  return (
    <>
      {!loading && <StoryGenerator onRequestAuth={mode => { setSearchParams({ mode }); setAuthRequested(true); }} />}
      {showAuth && (
        <dialog ref={authDialog} onCancel={closeAuth} className="sprout-auth-overlay" aria-labelledby="make-account-title">
          <div className="sprout-auth-overlay-bar">
            <button type="button" className="sprout-auth-overlay-back" onClick={closeAuth}>
              <span aria-hidden="true">&larr;</span> {authRequested ? 'Back to my plan' : 'Keep building without an account'}
            </button>
          </div>
          <AuthGate fromPlan={authRequested}>{null}</AuthGate>
        </dialog>
      )}
    </>
  );
}

export default function BookApp() {
  return <div className="sprout-app-entry"><AuthProvider><BookAppInner /></AuthProvider></div>;
}
