import { usePublicPageEntry } from '@/lib/usePublicPageEntry';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, PencilLine } from 'lucide-react';
import hero from '@/assets/storybook-hero.jpg';
import { StoryReader } from '@/components/StoryReader';
import { SAMPLE_GIFTS, SAMPLE_META, samplePages } from '@/lib/publicPages';
import { applyPageMeta } from '@/lib/pageMeta';
import { MAINTENANCE_CREDITS_PAUSED, MAINTENANCE_STATUS_SHORT } from '@/lib/pricing';
import './landing.css';
import './public-entry.css';

export default function Sample() {
  usePublicPageEntry();
  useEffect(() => applyPageMeta(SAMPLE_META), []);

  return (
    <div className="sprout-landing public-sample">
      <a className="sprout-skip" href="#main">Skip to content</a>
      <header className="sprout-header sprout-wrap">
        <Link className="sprout-brand" to="/" aria-label="Make, by The Children's Library - home"><img src="/favicon.svg" alt="" width="28" height="28" /><span translate="no">Make</span><span className="sprout-brand-parent">The Children's Library</span></Link>
        <nav aria-label="Main navigation"><Link className="sprout-nav-link" to="/">Home</Link><Link className="sprout-nav-link" to="/app?mode=sign-in">Sign in <ArrowRight aria-hidden="true" /></Link></nav>
      </header>
      <main id="main">
        <section className="sprout-sample-hero sprout-wrap" aria-labelledby="sample-title">
          <div>
            <p className="sprout-eyebrow"><BookOpen aria-hidden="true" /> Sample story</p>
            <h1 tabIndex={-1} id="sample-title">Fern and the<br /><em>Moon Lantern.</em></h1>
            <p className="sprout-intro">Follow Fern and Pip through the garden in this six-page sample. Turn the pages together or scroll down to read the whole story.</p>
            <div className="sprout-actions">
              <StoryReader title="Fern and the Moon Lantern" pages={samplePages}>
                <button type="button" className="sprout-button">Read together <BookOpen aria-hidden="true" /></button>
              </StoryReader>
              {MAINTENANCE_CREDITS_PAUSED
                ? <Link className="sprout-secondary" to="/"><ArrowLeft aria-hidden="true" /> Back to home</Link>
                : <Link className="sprout-secondary" to="/app">Create your first book <ArrowRight size={18} aria-hidden="true" /></Link>}
              {MAINTENANCE_CREDITS_PAUSED && <span className="sprout-note" role="status">{MAINTENANCE_STATUS_SHORT}</span>}
            </div>
          </div>
          <figure className="sprout-book-scene">
            <div className="sprout-art"><img src={hero} width="1429" height="804" fetchPriority="high" alt="Friendly illustrated dragons sitting on an open storybook" /></div>
            <figcaption><span>Illustrative artwork</span><span>Fixed sample</span></figcaption>
          </figure>
        </section>
        <section className="sprout-sample-pages sprout-wrap" aria-label="Sample story pages">
          {samplePages.map(({ page, text }) => (
            <article key={page} className="sprout-sample-page">
              <span className="sprout-page-number">Page {page}</span>
              <p>{text}</p>
            </article>
          ))}
        </section>
        <nav className="sample-gifts sprout-wrap" aria-labelledby="sample-gifts-title">
          <h2 id="sample-gifts-title">{SAMPLE_GIFTS.heading}</h2>
          <ul>
            {SAMPLE_GIFTS.ideas.map(({ guide, label, prompt }) => (
              <li key={guide.path}>
                <img src={guide.art} width="96" height="72" loading="lazy" alt="" />
                <Link to={guide.path}>{label}<ArrowRight size={18} aria-hidden="true" /></Link>
                <p>{prompt}</p>
              </li>
            ))}
          </ul>
        </nav>
        <section className="sprout-sample-edit sprout-wrap" aria-labelledby="sample-edit-title">
          <div><p className="sprout-eyebrow"><PencilLine aria-hidden="true" /> Your book is yours to shape</p><h2 id="sample-edit-title">Review every page before it becomes a keepsake.</h2></div>
          <p>Generated stories are a starting point. You can edit the words, review the illustrations and download the finished PDF when it feels right.</p>
          <Link className="inline-flex min-h-11 items-center underline underline-offset-4 font-bold" to="/bedtime-stories">Read a bedtime story with two endings</Link>
        </section>
      </main>
      <footer className="sprout-footer sprout-wrap"><Link className="sprout-brand" to="/"><img src="/favicon.svg" alt="" width="28" height="28" /><span translate="no">Make</span><span className="sprout-brand-parent">The Children's Library</span></Link><p>Little books. Made for reading together.</p><Link to="/app">Open your books <ArrowRight aria-hidden="true" /></Link></footer>
    </div>
  );
}
