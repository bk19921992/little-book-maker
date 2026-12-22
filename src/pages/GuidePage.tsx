import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronDown, Download, ExternalLink, PencilLine } from 'lucide-react';
import { track } from '@vercel/analytics/react';
import type { GuidePageContent } from '@/lib/publicPages';
import { applyPageMeta } from '@/lib/pageMeta';
import { ADDITIONAL_BOOK_POLICY, PAID_CHECKOUT_ENABLED, PAID_CHECKOUT_NOTICE, MAINTENANCE_CREDITS_PAUSED, MAINTENANCE_STATUS_SHORT } from '@/lib/pricing';
import './landing.css';

const STEP_ICONS = [BookOpen, PencilLine, Download];

export default function GuidePage({ guide }: { guide: GuidePageContent }) {
  useEffect(() => applyPageMeta(guide), [guide]);

  return (
    <div className="sprout-landing">
      <a className="sprout-skip" href="#main">Skip to content</a>
      <header className="sprout-header sprout-wrap">
        <Link className="sprout-brand" to="/" aria-label="Make, by The Children's Library - home"><img src="/favicon.svg" alt="" width="28" height="28" /><span translate="no">Make</span><span className="sprout-brand-parent">The Children's Library</span></Link>
        <nav aria-label="Main navigation"><Link className="sprout-nav-link" to="/sample">See a sample</Link><Link className="sprout-nav-link" to="/app?mode=sign-in">Sign in <ArrowRight aria-hidden="true" /></Link></nav>
      </header>
      <main id="main">
        <section className="sprout-process sprout-wrap" aria-labelledby="guide-title">
          <div>
            <p className="sprout-eyebrow"><BookOpen aria-hidden="true" /> {guide.eyebrow}</p>
            <h1 id="guide-title">{guide.heading}</h1>
            <p className="sprout-intro">{guide.intro}</p>
            {MAINTENANCE_CREDITS_PAUSED ? (
              <div className="sprout-actions"><Link className="sprout-button" to="/sample">See a sample story <ArrowRight aria-hidden="true" /></Link><span className="sprout-note" role="status">{MAINTENANCE_STATUS_SHORT}</span></div>
            ) : (
              <>
                <div className="sprout-actions"><Link className="sprout-button" to="/app" onClick={() => track(guide.cta.event)}>{guide.cta.label} <ArrowRight aria-hidden="true" /></Link><Link className="sprout-secondary" to="/sample">See a sample story</Link></div>
                <p className="sprout-note">Your first book and PDF are free. {ADDITIONAL_BOOK_POLICY} {!PAID_CHECKOUT_ENABLED && PAID_CHECKOUT_NOTICE} Printed books are in preparation.</p>
              </>
            )}
          </div>
          <ol className="sprout-steps">
            {guide.steps.map((step, index) => {
              const Icon = STEP_ICONS[index % STEP_ICONS.length];
              return <li key={step.title}><span className="sprout-step-number">{String(index + 1).padStart(2, '0')}</span><div><h2>{step.title}</h2><p>{step.text}</p></div><Icon aria-hidden="true" /></li>;
            })}
          </ol>
        </section>
        {guide.faq.length > 0 && (
          <section className="sprout-faq sprout-wrap" aria-labelledby="guide-faq-title">
            <div><h2 id="guide-faq-title">Before you start</h2></div>
            <div className="sprout-questions">
              {guide.faq.map(({ question, answer }) => <details key={question}><summary>{question}<ChevronDown aria-hidden="true" /></summary><p>{answer}</p></details>)}
            </div>
          </section>
        )}
        <section className="sprout-audience sprout-wrap" aria-labelledby="ready-made-title">
          <div>
            <p className="sprout-eyebrow">{guide.library.eyebrow}</p>
            <h2 id="ready-made-title">{guide.library.heading[0]}<br />{guide.library.heading[1]}</h2>
            <p>{guide.library.text}</p>
          </div>
          <ul>
            {guide.library.links.map(([label, url]) => (
              <li key={url}><h3><a href={url} target="_blank" rel="noopener">{label} <ExternalLink aria-hidden="true" size={16} /></a></h3></li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="sprout-footer sprout-wrap"><Link className="sprout-brand" to="/"><img src="/favicon.svg" alt="" width="28" height="28" /><span translate="no">Make</span><span className="sprout-brand-parent">The Children's Library</span></Link><p>Little books. Made for reading together.</p><a href={guide.footerLink[1]} target="_blank" rel="noopener">{guide.footerLink[0]}</a><Link to="/app">Open your books <ArrowRight aria-hidden="true" /></Link></footer>
    </div>
  );
}
