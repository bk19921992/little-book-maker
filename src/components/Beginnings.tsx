import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { MAINTENANCE_CREDITS_PAUSED, MAINTENANCE_STATUS_SHORT, PRICES, PRINT_ORDERS_ENABLED, PRINT_PRICE_LABEL } from '../lib/pricing';
import { themePresets } from '../lib/presets';
import { characters, choices, genres, readPicks, type Picks } from '../lib/homeChoices';
import { chooseHome, homeMilestone, seeHome } from '../lib/homeExperiment';
import './beginnings.css';

type Step = 0 | 1 | 2;
type Panel = 'sample' | 'how' | Step;
type Props = {
  onReview: (picks: Picks) => void;
  onFullSetup: (picks: Picks) => void;
};
const titles = ['What kind of story?', 'Who’s in the story?', 'How should it look?'];
const captions = ['Off to explore', 'A gentle goodnight', 'Finding a friend'];
const descriptions = [
  'A rabbit flying above a meadow in a striped balloon',
  'A bear sailing a paper boat under a crescent moon',
  'A black cat surrounded by wildflowers',
];
const samples = [
  ['Little Rabbit had packed a carrot, a map and a very large sky.',
    'Up went the balloon. Down below, the trees turned into broccoli.',
    'At last she spotted home. Mum had drawn a giant carrot on the lawn.'],
  ['“Wait for me,” whispered Bear. But the moon kept sailing on.',
    'Bear folded a boat from his map and slipped it into the lake.',
    'The moon was waiting in the water, right beside him.'],
];
const price = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(PRICES.exportSingle / 100);
const draftKey = 'make.quick-picks.v1';

function Art({ index, decorative = false }: { index: number; decorative?: boolean }) {
  return <img src={'/beginnings/' + index + '.jpg'} width="1080" height="900"
    alt={decorative ? '' : descriptions[index]} />;
}

function Arrow() { return <ArrowRight className="arrow" aria-hidden="true" />; }
function Price() {
  return <p className="price"><strong>First book free.</strong> Then {price} per book, PDF included.</p>;
}
function Kicker({ children }: { children: string }) {
  return <p className="kicker"><span aria-hidden="true">✦</span>{children}</p>;
}
function Sample({ index }: { index: 0 | 1 }) {
  const [page, turn] = useState(0);
  return <>
    <Art index={index} />
    <p aria-live="polite">{samples[index][page]}</p>
    <div className="turn">
      <button aria-label="Previous sample page" onClick={() => turn((page + 2) % 3)}><Arrow /></button>
      <span>Sample {page + 1} / 3</span>
      <button aria-label="Next sample page" onClick={() => turn((page + 1) % 3)}><Arrow /></button>
    </div>
  </>;
}

const defaultPicks = (arm: string): Picks => arm === 'C'
  ? ['Friendship', 'Curious cat', 'Calm pastels']
  : ['', '', ''];

// Shelf and bedtime shortcuts can skip the genre screen entirely. Restore
// the actual route, including a return to a previous step with Back.
const routes: Step[][] = [[0], [0, 1], [0, 1, 2], [1], [1, 2]];
function readQuickDraft(arm: string): { path: Step[]; values: Picks } | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey) || 'null');
    if (draft?.arm !== arm || !Number.isFinite(draft.savedAt) ||
      Date.now() < draft.savedAt || Date.now() - draft.savedAt >= 86_400_000) return null;
    const values = readPicks(draft.values);
    if (arm === 'C') return values.every(Boolean) ? { path: [], values } : null;
    // Old drafts recorded just the selections.
    const savedPath = draft.path === undefined ? (values[1] ? [1, 2] : [1]) : draft.path;
    const path = routes.find(route => Array.isArray(savedPath) && route.length === savedPath.length &&
      route.every((step, index) => step === savedPath[index]));
    if (!path) return null;
    const step = path[path.length - 1];
    if (values.slice(0, step).some(value => !value) || values.slice(step + 1).some(Boolean)) return null;
    return { path, values };
  } catch { return null; }
}

export function Beginnings({ onReview, onFullSetup }: Props) {
  const [selection] = useState(() => chooseHome(window.location.search));
  const { arm } = selection;
  const [restored] = useState(() => readQuickDraft(arm));
  const [picks, setPicks] = useState(() => restored?.values ?? defaultPicks(arm));
  const [path, setPath] = useState<Step[]>(() => restored?.path ?? []);
  const [panel, setPanel] = useState<Panel | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);
  const focusNext = useRef(false);
  const step = path[path.length - 1];

  useEffect(() => { if (!MAINTENANCE_CREDITS_PAUSED) seeHome(selection); }, [selection]);
  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    main.current?.querySelector('h1')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [path]);
  useEffect(() => {
    if (panel !== null) modal.current?.showModal();
  }, [panel]);

  function close() {
    modal.current?.close();
    setPanel(null);
  }
  function advance(next: Step, values: Picks = picks) {
    const route = [...path, next];
    close();
    homeMilestone('start');
    focusNext.current = true;
    keepPicks(values, route);
    setPath(route);
  }
  function keepPicks(values: Picks, draftPath: Step[]) {
    try { sessionStorage.setItem(draftKey, JSON.stringify({ arm, path: draftPath, values, savedAt: Date.now() })); } catch { /* optional */ }
  }
  function clearPicks() {
    try { sessionStorage.removeItem(draftKey); } catch { /* optional */ }
  }
  function back() {
    const previous = path.slice(0, -1);
    const values: Picks = previous.length
      ? [picks[0], previous[previous.length - 1] === 1 ? picks[1] : '', '']
      : defaultPicks(arm);
    if (previous.length) keepPicks(values, previous);
    else clearPicks();
    setPicks(values);
    focusNext.current = true;
    setPath(previous);
  }
  function review(values: Picks) {
    homeMilestone('start');
    clearPicks();
    onReview(values);
  }
  function pick(field: Step, name: string) {
    const next: Picks = [...picks];
    next[field] = name;
    setPicks(next);
    if (arm === 'C') {
      homeMilestone('start');
      keepPicks(next, []);
      return close();
    }
    if (field === 2) return review(next);
    advance(field === 0 ? 1 : 2, next);
  }
  function options(field: Step, all = false) {
    return <>
      {choices[field].slice(0, field === 0 && !all ? 3 : undefined).map((name, index) => (
        <button key={name} className="choice" aria-pressed={picks[field] === name} onClick={() => pick(field, name)}>
          {field === 2
            ? <span className="swatch" aria-hidden="true">{themePresets.find(t => t.name === name)?.palette.map(colour =>
              <i key={colour} style={{ backgroundColor: colour }} />)}</span>
            : index < 3 && <Art index={index} decorative />}
          {name}<Arrow />
        </button>
      ))}
      {field === 0 && !all && <button className="peek" onClick={() => setPanel(0)}>More story types</button>}
    </>;
  }
  function slot(field: Step) {
    return <button className="slot" aria-haspopup="dialog" onClick={() => setPanel(field)}>{picks[field].toLowerCase()}</button>;
  }
  const start = <button className="cta" onClick={() => advance(0)}>Make my first book <Arrow /></button>;
  function opening() {
    if (MAINTENANCE_CREDITS_PAUSED) return <div className="shelf"><h1 tabIndex={-1}>Story studio</h1>
      <p role="status">{MAINTENANCE_STATUS_SHORT}</p><Link className="detail-link" to="/sample">Try the story reader</Link></div>;
    if (step !== undefined) return <section className="flow">
      <div className="row"><button onClick={back}>← Back</button><Kicker>{'Set up · ' + (step + 1) + ' of 3'}</Kicker></div>
      <div className="progress" aria-hidden="true"><div style={{ width: (step + 1) * 100 / 3 + '%' }} /></div>
      <h1 tabIndex={-1}>{titles[step]}</h1>
      {options(step)}
    </section>;
    switch (arm) {
      case 'A': return <section className="hero">
        <div className="copy">
          <Kicker>The picture-book studio</Kicker>
          <h1 tabIndex={-1}>Make a book<br /><em>all their own.</em></h1>
          <p className="intro">Choose a story, a character and an illustration style. Read it together as a PDF.</p>
          <div className="action">{start}<Price /></div>
        </div>
        <div className="visual">
          <span aria-hidden="true" className="spark">✦</span><span aria-hidden="true" className="spark r">✧</span>
          <button className="cover" aria-label="Read Up, Up, Little Rabbit sample" onClick={() => setPanel('sample')}>
            <strong>Up, Up,<br />Little Rabbit</strong><Art index={0} />
          </button>
          <button className="peek" onClick={() => setPanel('sample')}>Look inside the sample</button>
        </div>
      </section>;
      case 'B': return <section className="shelf">
        <Kicker>Make a picture book</Kicker>
        <h1 tabIndex={-1}>What shall we read tonight?</h1><Price />
        <div className="tiles">{genres.slice(0, 3).map((name, i) =>
          <button key={name} className="tile" onClick={() => pick(0, name)}>
            <Art index={i} decorative />
            <span className="row"><span><strong>{name}</strong><small>{captions[i]}</small></span><Arrow /></span>
          </button>)}</div>
        <button className="peek" onClick={() => setPanel(0)}>Browse more story types</button>
      </section>;
      case 'C': return <section className="studio">
        <Kicker>Tap the underlined words</Kicker>
        <h1 tabIndex={-1}>Build a book in a sentence.</h1>
        <div className="canvas">
          <div>
            <div className="sentence">Make {picks[0] === 'Adventure' ? 'an' : 'a'} {slot(0)} story about a {slot(1)} in {slot(2)}.</div>
            <button className="cta" onClick={() => review(picks)}>Review my choices <Arrow /></button><Price />
          </div>
          <div className="stamp"><Art index={characters.indexOf(picks[1])} /><span>Character sample</span></div>
        </div>
      </section>;
      case 'D': return <section className="hero">
        <div className="sample"><Sample index={1} /></div>
        <div className="copy">
          <Kicker>A story for lights out</Kicker>
          <h1 tabIndex={-1}>Make tonight’s <em>bedtime story.</em></h1>
          <p className="intro">Read a little of <i>Bear and the Moon</i>, then choose who stars in your own picture book.</p>
          <div className="action">
            <button className="cta" onClick={() => pick(0, 'Bedtime')}>Start a bedtime book <Arrow /></button><Price />
            <button className="alt" onClick={() => advance(0)}>Choose another story type</button>
          </div>
        </div>
      </section>;
    }
  }

  return <div className={'beginnings ' + arm} data-edition={arm}>
    <a className="sr-only focus:not-sr-only" href="#main">Skip to content</a>
    <header>
      <Link className="logo" to="/" aria-label="Make home" onClick={() => {
        clearPicks(); setPath([]); setPicks(defaultPicks(arm)); window.scrollTo(0, 0);
      }}>
        <svg viewBox="0 0 40 40" aria-hidden="true"><path fill="currentColor" d="M1 10q11 -2 17 5v22Q10 30 1 32M39 10q-11 -2 -17 5v22q8 -7 17 -5M20 0q1 7 8 7 -7 1 -8 7 -1 -6 -8 -7 7 0 8 -7"/></svg>
        <span translate="no">Make</span><span className="library">The Children’s<br />Library</span>
      </Link>
      <nav aria-label="Main navigation" className="tools">
        <button onClick={() => setPanel('how')}>How it works</button>
        <Link to="/app?mode=sign-in" className="pill">Sign in</Link>
      </nav>
    </header>
    <main id="main" ref={main}>{opening()}</main>
    <footer>
      <span>{PRINT_ORDERS_ENABLED ? `Printed books · ${PRINT_PRICE_LABEL} delivered` : 'Printed books coming soon'}</span>
      {!MAINTENANCE_CREDITS_PAUSED && <button onClick={() => {
        homeMilestone('start'); clearPicks(); onFullSetup(picks);
      }}>All setup options</button>}
      <Link to="/sample">Try the story reader</Link>
    </footer>
    <dialog ref={modal} aria-labelledby="begin-panel" onCancel={close}>
      <div className="row">
        <h2 id="begin-panel">{panel === 'sample' ? 'Up, Up, Little Rabbit' : panel === 'how' ? 'How it works' :
          panel === null ? '' : titles[panel]}</h2>
        <button className="close" aria-label="Close" onClick={close}><X aria-hidden="true" /></button>
      </div>
      {panel === 'sample' && <><Sample index={0} />{start}</>}
      {panel === 'how' && <>
        <p>Choose a story, a character and colours. You can change the suggested setting or add names before you create your plan.</p>
        <p>Preview your plan before signing in. Make uses AI to write and illustrate your book. Review the pages, edit them and download your PDF.</p>
        <Price /><p>Additional books are paid for before generation. {PRINT_ORDERS_ENABLED ? `A printed 210 x 210 mm hardcover is ${PRINT_PRICE_LABEL} including UK delivery.` : 'Printed books are coming soon.'}</p>
        <Link className="detail-link" to="/sample">Try the story reader</Link>
      </>}
      {typeof panel === 'number' && options(panel, true)}
    </dialog>
  </div>;
}
