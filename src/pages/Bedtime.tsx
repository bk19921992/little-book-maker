import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, BookOpen, Check, Copy, Download, Moon, Printer, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BEDTIME_STORIES, MOON_STORY, NEXT_READS, READING_SHEET } from '@/lib/bedtimeStories';
import { GUIDE_PRICE, SITE } from '@/lib/publicPages';
import { applyPageMeta } from '@/lib/pageMeta';
import { MAINTENANCE_CREDITS_PAUSED } from '@/lib/pricing';
import { usePublicPageEntry } from '@/lib/usePublicPageEntry';
import './bedtime.css';

export default function Bedtime({ path }: { path: string }) {
  const story = BEDTIME_STORIES.find(page => page.path === path)!;
  const mainStory = story === MOON_STORY;
  const storyLink = SITE + story.path;
  const [notice, setNotice] = useState<'idle' | 'copied' | 'manual'>('idle');
  const canShare = typeof navigator.share === 'function';
  const start = useRef<HTMLParagraphElement>(null);
  usePublicPageEntry();
  useEffect(() => applyPageMeta(story), [story]);

  async function shareStory() {
    setNotice('idle');
    try {
      // The OS handles delivery. Never include the current URL, draft or selected ending.
      await navigator.share({
        title: story.name,
        text: 'A free bedtime story with two endings. Which would you choose?',
        url: storyLink,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setNotice('manual');
    }
  }

  async function copyLink() {
    try {
      // Copy only the published story. Never copy a visitor's URL or book.
      await navigator.clipboard.writeText(storyLink);
      setNotice('copied');
    } catch {
      setNotice('manual');
    }
  }

  return (
    <div className="bedtime">
      <a className="sr-only focus:not-sr-only" href="#story">Skip to the story</a>
      <header>
        <Link className="bt-logo" to="/" aria-label="Make home"><img src="/favicon.svg" alt="" width="28" height="28" />Make</Link>
        <Link to="/sample"><BookOpen size={17} aria-hidden />Sample book</Link>
      </header>
      <main>
        <article aria-labelledby="bt-title">
          <section className="bt-opening">
            <div>
              <p className="bt-kicker"><Moon size={16} aria-hidden /> Free bedtime story</p>
              <h1 id="bt-title" tabIndex={-1}>{story.name}</h1>
            </div>
            <img className="bt-art" src={story.art} width="800" height="560" alt={story.alt} fetchPriority="high" />
            <div className="bt-intro">
              <p>Read aloud, then let your child choose how the story ends.</p>
              <button type="button" className="bt-button" onClick={() => {
                start.current?.focus({ preventScroll: true });
                start.current?.scrollIntoView({ block: 'start' });
              }}>Read together <ArrowDown aria-hidden size={18} /></button>
            </div>
          </section>
          <div className="bt-text">
            <p id="story" ref={start} tabIndex={-1}>{story.text[0]}</p>
            {story.text.slice(1).map(line => <p key={line}>{line}</p>)}
            <h2>{story.question}</h2>
            <p className="bt-hint">Choose an ending to read aloud.</p>
            {story.choices.map(([label, ending]) => (
              <details key={label}><summary>{label}</summary><p>{ending}</p></details>
            ))}
            <div className="bt-paper-endings">
              {story.choices.map(([label, ending]) => (
                <div key={label}><strong>{label}</strong><p>{ending}</p></div>
              ))}
            </div>
            <div className="bt-tools" role="group" aria-label="Share or print this story">
              {canShare && (
                <button type="button" className="bt-share" onClick={shareStory}>
                  <Share2 aria-hidden size={17} /> Share story
                </button>
              )}
              <button type="button" onClick={copyLink}>
                {notice === 'copied' ? <Check aria-hidden size={17} /> : <Copy aria-hidden size={17} />}
                Copy story link
              </button>
              <button type="button" onClick={() => window.print()}><Printer aria-hidden size={17} /> Print story</button>
            </div>
            <div role="status" aria-atomic="true">
              {notice === 'copied' && 'Link copied'}
              {notice === 'manual' && <p className="bt-manual">Copy this public link <a href={storyLink}>{storyLink}</a></p>}
            </div>
          </div>
          <div className="bt-print">
            <img src="/guides/bedtime-qr.svg" alt="" width="68" height="68" />
            <p>Read together with Make · The Children’s Library<br /><a href={SITE + MOON_STORY.path}>make.thechildrenslibrary.uk/bedtime-stories</a></p>
          </div>
        </article>
        {!MAINTENANCE_CREDITS_PAUSED && (
          <section className="bt-create" aria-labelledby="bt-create-title">
            <h2 id="bt-create-title">Make a story of your own</h2>
            <p>Pick the characters and the pictures. See the plan before you sign in.</p>
            <Link to="/app" className="bt-button">Start a picture book <ArrowRight aria-hidden size={18} /></Link>
            <small>{GUIDE_PRICE}</small>
          </section>
        )}
        {mainStory ? (
          <section className="bt-next" aria-labelledby="bt-next-title">
            <p className="bt-kicker">For grown-ups · Optional feedback</p>
            <h2 id="bt-next-title">What would you like next time?</h2>
            <p>Choose another free story. We use page visit totals to help decide what to write next.</p>
            <ul>{NEXT_READS.map(next => (
              <li key={next.path}>
                <a href={next.path}>
                  <img src={next.art} width="84" height="70" loading="lazy" alt="" />
                  <span><strong>{next.preference}</strong>{next.name}</span>
                  <ArrowRight aria-hidden size={18} />
                </a>
              </li>
            ))}</ul>
            <div className="bt-sheet">
              <p>Keep all four story links on one page. Tap a title or scan a code at bedtime.</p>
              <a href={READING_SHEET.path} download><Download size={18} aria-hidden />{READING_SHEET.label}</a>
            </div>
          </section>
        ) : (
          <div className="bt-next"><Link to={MOON_STORY.path}>Read {MOON_STORY.name} <ArrowRight aria-hidden size={18} /></Link></div>
        )}
      </main>
      <footer><Link to="/">Make</Link><a href="https://thechildrenslibrary.uk/guides/bedtime-stories-for-children.html">Find more bedtime books <ArrowRight aria-hidden size={16} /></a></footer>
    </div>
  );
}
