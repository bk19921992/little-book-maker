import { usePublicPageEntry } from '@/lib/usePublicPageEntry';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronDown, Download, ExternalLink, PencilLine } from 'lucide-react';
import { track } from '@vercel/analytics/react';
import { GUIDE_PRICE, GUIDE_PRINT, GUIDE_PRINT_ON_SALE, type GuidePageContent } from '@/lib/publicPages';
import { PRINT_ORDERS_ENABLED } from '@/lib/pricing';
import { applyPageMeta } from '@/lib/pageMeta';
import { PAID_CHECKOUT_ENABLED, PAID_CHECKOUT_NOTICE, MAINTENANCE_CREDITS_PAUSED, MAINTENANCE_STATUS_SHORT } from '@/lib/pricing';
import './landing.css';
import './public-entry.css';

const STEP_ICONS = [BookOpen, PencilLine, Download];

export default function GuidePage({ guide }: { guide: GuidePageContent }) {
  usePublicPageEntry();
  useEffect(() => applyPageMeta(guide), [guide]);

  return (
    <div className="sprout-landing public-guide">
      <a className="sprout-skip" href="#main">Skip to content</a>
      <header className="sprout-header sprout-wrap">
        <Link className="sprout-brand" to="/" aria-label="Make, by The Children's Library - home"><img src="/favicon.svg" alt="" width="28" height="28" /><span translate="no">Make</span><span className="sprout-brand-parent">The Children's Library</span></Link>
        <nav aria-label="Main navigation"><Link className="sprout-nav-link" to="/sample">See a sample</Link><Link className="sprout-nav-link" to="/app?mode=sign-in">Sign in <ArrowRight aria-hidden="true" /></Link></nav>
      </header>
      <main id="main">
        <section className="guide-intro sprout-wrap" aria-labelledby="guide-title">
          <h1 id="guide-title" tabIndex={-1}>{guide.heading}</h1>
          <div className="guide-art">
            <img src={guide.art} alt="" width="600" height="450" fetchPriority="high" />
          </div>
          <p className="sprout-intro">{guide.intro}</p>
          <div className="sprout-actions">
            {MAINTENANCE_CREDITS_PAUSED ? (
              <>
                <Link className="sprout-button" to="/sample">See a sample story <ArrowRight aria-hidden="true" /></Link>
                <span className="sprout-note" role="status">{MAINTENANCE_STATUS_SHORT}</span>
              </>
            ) : (
              <>
                <Link className="sprout-button" to="/app" onClick={() => track(guide.cta.event)}>
                  {guide.cta.label} <ArrowRight aria-hidden="true" />
                </Link>
                <Link className="guide-sample" to="/sample"><BookOpen aria-hidden="true" size={18} /> See a sample story</Link>
                <p className="sprout-note">{GUIDE_PRICE} {!PAID_CHECKOUT_ENABLED && PAID_CHECKOUT_NOTICE}</p>
              </>
            )}
          </div>
        </section>
        <section className="guide-steps sprout-wrap" aria-label="How it works">
          <ol className="sprout-steps">
            {guide.steps.map((step, index) => {
              const Icon = STEP_ICONS[index % STEP_ICONS.length];
              return <li key={step.title}><span className="sprout-step-number">{String(index + 1).padStart(2, '0')}</span><div><h2>{step.title}</h2><p>{step.text}</p></div><Icon aria-hidden="true" /></li>;
            })}
          </ol>
          <p className="guide-print">{PRINT_ORDERS_ENABLED ? GUIDE_PRINT_ON_SALE : GUIDE_PRINT}</p>
          <Link to="/bedtime-stories" className="inline-flex items-center min-h-11 underline underline-offset-4 font-bold">Read a free bedtime story with two endings</Link>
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
