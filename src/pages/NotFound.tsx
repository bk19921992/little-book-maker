import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import './landing.css';

export default function NotFound() {
  return (
    <div className="sprout-landing" style={{ minHeight: '100vh' }}>
      <header className="sprout-header sprout-wrap">
        <Link className="sprout-brand" to="/" aria-label="Make, by The Children's Library - home"><img src="/favicon.svg" alt="" width="28" height="28" /><span translate="no">Make</span><span className="sprout-brand-parent">The Children's Library</span></Link>
      </header>
      <main id="main" className="sprout-hero sprout-wrap">
        <div>
          <p className="sprout-eyebrow">Page not found</p>
          <h1>This page has wandered off.</h1>
          <p className="sprout-intro">The address may be mistyped, or the page may have moved. Your saved books are safe in your account.</p>
          <div className="sprout-actions">
            <Link className="sprout-button" to="/">Go to the home page <ArrowRight aria-hidden="true" /></Link>
            <Link className="sprout-secondary" to="/app?mode=sign-in">Open your books</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
