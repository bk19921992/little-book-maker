import { FormEvent, ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, LogIn, UserPlus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import storyArt from '@/assets/storybook-hero.jpg';

interface AuthGateProps {
  children: ReactNode;
  fromPlan?: boolean;
}

export const AuthGate: React.FC<AuthGateProps> = ({ children, fromPlan = false }) => {
  const { user, loading, error, clearError, signIn, signUp } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [confirmationSent, setConfirmationSent] = useState(false);
  const mode = searchParams.get('mode') === 'sign-up' ? 'sign-up' : 'sign-in';
  const heading = useRef<HTMLHeadingElement>(null);
  const previousMode = useRef(mode);
  useLayoutEffect(() => {
    if (previousMode.current !== mode) heading.current?.focus();
    previousMode.current = mode;
  }, [mode]);
  const [formLoading, setFormLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!email || !password) {
      return;
    }

    setFormLoading(true);
    clearError();

    try {
      if (mode === 'sign-in') {
        await signIn(email, password);
      } else {
        setConfirmationSent(await signUp(email, password));
      }
    } catch (err) {
      console.error('[AuthGate] Authentication failed', err);
    } finally {
      setFormLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gradient-soft" aria-label="Loading your books">
        <Loader2 className="w-8 h-8 animate-spin text-primary" aria-hidden="true" />
        <span role="status" className="sr-only">Opening your books</span>
      </main>
    );
  }

  if (user) {
    return <>{children}</>;
  }

  return (
    <div className="make-account-room">
      <aside className="make-account-frontispiece" aria-label="Your next step">
        <p className="make-kicker">The Children’s Library</p>
        <p className="make-account-invitation">{fromPlan ? 'From plan to picture book.' : 'A place for your little books.'}</p>
        <p>{fromPlan ? 'Review your story plan before writing or illustrating.' : 'Find your saved books and pick up where you left off.'}</p>
        <figure><img src={storyArt} width="1429" height="804" alt="" /></figure>
      </aside>
      <section className="make-account-form" aria-labelledby="make-account-title">
        <header className="space-y-2">
          <p className="make-kicker">Your account</p>
          <h1 ref={heading} id="make-account-title" tabIndex={-1}>{mode === 'sign-in' ? 'Sign in' : 'Create your account'}</h1>
          <p>{fromPlan ? 'Sign in or create an account to keep working on your story plan.' : mode === 'sign-in' ? 'Open your shelf or get back to your story.' : 'Create an account to make and save your books.'}</p>
        </header>
          {confirmationSent && <p role="status" className="mb-4 rounded-lg bg-muted p-4 text-sm">Check your email for a confirmation link, then return here to sign in.</p>}
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="auth-email">Email</label>
              <Input
                id="auth-email"
                name="email"
                autoComplete="email"
                spellCheck={false}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="auth-password">Password</label>
              <Input
                id="auth-password"
                name="password"
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                minLength={8}
                required
              />
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full" disabled={formLoading}>
              {formLoading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : mode === 'sign-in' ? (
                <LogIn className="w-4 h-4 mr-2" />
              ) : (
                <UserPlus className="w-4 h-4 mr-2" />
              )}
              {mode === 'sign-in' ? 'Sign In' : 'Create Account'}
            </Button>
          </form>

          <div className="make-account-links">
            {mode === 'sign-in' ? (
              <button
                className="text-primary font-medium underline underline-offset-4"
                onClick={() => {
                  setSearchParams({ mode: 'sign-up' });
                  setConfirmationSent(false);
                  clearError();
                }}
                type="button"
              >
                Need an account? Create one
              </button>
            ) : (
              <button
                className="text-primary font-medium underline underline-offset-4"
                onClick={() => {
                  setSearchParams({ mode: 'sign-in' });
                  setConfirmationSent(false);
                  clearError();
                }}
                type="button"
              >
                Have an account? Sign in
              </button>
            )}
          </div>
        <Link to="/" className="make-account-home">Make home</Link>
      </section>
    </div>
  );
};
