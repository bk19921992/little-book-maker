import { usePublicPageEntry } from '@/lib/usePublicPageEntry';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Sprout, PencilLine, Download, ChevronDown } from 'lucide-react';
import { PRICES, ADDITIONAL_BOOK_POLICY, PAID_CHECKOUT_ENABLED, PAID_CHECKOUT_NOTICE, PRINT_ORDERS_ENABLED, PRINT_PRICE_LABEL } from '@/lib/pricing';
import TraderDetails from '@/components/TraderDetails';
import { Beginnings } from '@/components/Beginnings';
import { homeMilestone } from '@/lib/homeExperiment';
import './landing.css';

const questions = [
  ['What can I personalise?', 'Choose your characters, the setting, the kind of story and the illustration style. You can review the story and edit its pages before downloading.'],
  ['How do I get my book?', 'Download your finished book as a PDF to read together or print at home. Your books are saved to your account.'],
  ['Is there a free book?', 'Your first PDF download is free. Re-download that same book without paying again. Each additional book, PDF included, is £2.99, paid before generation.'],
  ['Can I order a printed book?', PRINT_ORDERS_ENABLED
    ? `Yes. ${PRINT_PRICE_LABEL} including UK delivery buys one 210 x 210 mm hardcover of your finished book, printed and posted. You review every page first.`
    : 'Not yet. Printed book ordering is still in preparation. For now, you can download a PDF.'],
  ['How are the stories made?', 'Make, from The Children\'s Library, uses AI to write and illustrate your story from your choices. Always review the words and pictures before sharing them with a child.'],
];

export default function Landing() {
  usePublicPageEntry();
  const navigate = useNavigate();
  const fullSetup = () => {
    homeMilestone('start');
    navigate('/app?setup=full#make-setup-title');
  };
  return (
    <>
      <Beginnings
        onReview={picks => navigate('/app', { state: { quickPicks: picks } })}
        onFullSetup={picks => navigate('/app?setup=full#make-setup-title', { state: { manualPicks: picks } })}
      />
      <div className="sprout-landing">
        <div className="sprout-promise"><div className="sprout-wrap"><span>Made from your ideas</span><span>Words you can edit</span><span>A PDF to keep</span></div></div>
        <section className="sprout-process sprout-wrap" id="how-it-works" aria-labelledby="process-title">
          <div><p className="sprout-eyebrow">From "what if" to "one more page"</p><h2 id="process-title">You bring the spark.<br />The story grows from there.</h2><p>No blank page to start with. Just a few choices about the world you want to make.</p></div>
          <ol className="sprout-steps">
            <li><span className="sprout-step-number">01</span><div><h3>Make it theirs</h3><p>Pick the characters, the setting and the picture style. A moon adventure? A gentle woodland tale? Start with what they love.</p></div><Sprout aria-hidden="true" /></li>
            <li><span className="sprout-step-number">02</span><div><h3>Give it your finishing touch</h3><p>Review the words and illustrations. Edit the pages until the story feels right for your family.</p></div><PencilLine aria-hidden="true" /></li>
            <li><span className="sprout-step-number">03</span><div><h3>Read it together</h3><p>Download your book as a PDF. Keep it for another bedtime or print it at home.</p></div><Download aria-hidden="true" /></li>
          </ol>
        </section>
        <section className="sprout-audience sprout-wrap" aria-labelledby="audience-title"><div><p className="sprout-eyebrow">For grown-ups with a story to share</p><h2 id="audience-title">Their interests.<br />Your time together.</h2></div><ul><li><h3>Parents and carers</h3><p>Make a bedtime story around the characters and places your child keeps talking about.</p></li><li><h3>Grandparents and family</h3><p>Bring a little of your own imagination to the next story you read together.</p></li><li><h3>A book to keep</h3><p>Save a PDF for family reading. You review every page before it becomes part of their bookshelf.</p></li></ul></section>
        <section className="sprout-pricing sprout-wrap" id="pricing" aria-labelledby="pricing-title"><div><p className="sprout-eyebrow">Simple prices. No subscription needed.</p><h2 id="pricing-title">Start with one<br />free story.</h2></div><div className="sprout-price-grid"><article><span className="sprout-eyebrow">Your first book</span><p className="sprout-price">Free</p><h3>Your first PDF download</h3><p>Your first generation and PDF are free. Keep re-downloading that same PDF for free.</p><button className="sprout-button" onClick={fullSetup}>Create your free book <ArrowRight aria-hidden="true" /></button></article><article><span className="sprout-eyebrow">After your free book</span><p className="sprout-price">{new Intl.NumberFormat('en-GB', {style:'currency',currency:'GBP'}).format(PRICES.exportSingle / 100)}</p><h3>Each additional book</h3><p>{ADDITIONAL_BOOK_POLICY} {!PAID_CHECKOUT_ENABLED && PAID_CHECKOUT_NOTICE}</p></article><article><span className="sprout-eyebrow">{PRINT_ORDERS_ENABLED ? 'Printed book' : 'Coming soon'}</span><p className="sprout-price">{PRINT_ORDERS_ENABLED ? PRINT_PRICE_LABEL : 'Print'}</p><h3>A hardcover to your door</h3><p>{PRINT_ORDERS_ENABLED ? `One 210 x 210 mm hardcover, printed and posted. ${PRINT_PRICE_LABEL} including UK delivery, paid at checkout after you have reviewed every page.` : 'Printing and delivery will be a separate cost. The delivered price is still being confirmed. No orders or payments are taken yet.'}</p></article></div></section>
        <section className="sprout-print sprout-wrap" aria-labelledby="print-title"><div><p className="sprout-eyebrow">{PRINT_ORDERS_ENABLED ? `Printed books · ${PRINT_PRICE_LABEL} delivered` : 'Printed books are coming soon'}</p><h2 id="print-title">From your screen<br />to their bookshelf.</h2><p>{PRINT_ORDERS_ENABLED ? `A 210 x 210 mm hardcover - a sturdy square book made for small hands - printed to order and posted to your door. ${PRINT_PRICE_LABEL} including UK delivery, paid at checkout.` : 'The planned first print option is a 210 x 210 mm hardcover - a sturdy square book made for small hands. Printer page requirements are still being confirmed.'}</p></div><ol className="sprout-steps"><li><span className="sprout-step-number">01</span><div><h3>Review your finished book</h3><p>Check the story, illustrations and print preview before ordering.</p></div></li><li><span className="sprout-step-number">02</span><div><h3>See the full delivered price</h3><p>Choose your delivery address. See printing, postage and any tax before payment.</p></div></li><li><span className="sprout-step-number">03</span><div><h3>Printed on demand</h3><p>{PRINT_ORDERS_ENABLED ? 'Your approved book goes to our print partner and is delivered to the address you give at checkout.' : 'Once this service opens, your approved book will be sent to a print partner and delivered to your chosen address. For now, download a PDF and print at home.'}</p></div></li></ol></section>
        <section className="sprout-story-note" aria-labelledby="story-note-title"><div className="sprout-wrap"><BookOpen aria-hidden="true" /><p className="sprout-eyebrow">For the stories only you would think of</p><h2 id="story-note-title">A brave little fox.<br />A very shy dragon.<br />Whatever comes next.</h2><p>You choose the world. Leave room for a little wonder.</p><p><Link to="/bedtime-stories" className="underline underline-offset-4 font-bold">Read a free bedtime story with two endings</Link></p><button className="sprout-button" onClick={fullSetup}>Make a story of your own <ArrowRight aria-hidden="true" /></button></div></section>
        <section className="sprout-faq sprout-wrap" aria-labelledby="faq-title"><div><p className="sprout-eyebrow">Before you begin</p><h2 id="faq-title">A few things<br />worth knowing.</h2><p>Start with your free PDF. {PAID_CHECKOUT_ENABLED ? 'Each additional book, PDF included, is £2.99. Printed orders are not available yet.' : 'Paid downloads and printed orders are still in preparation.'}</p></div><div className="sprout-questions">{questions.map(([question, answer]) => <details key={question}><summary>{question}<ChevronDown aria-hidden="true" /></summary><p>{answer}</p></details>)}</div></section>
        <footer className="sprout-footer sprout-wrap"><Link className="sprout-brand" to="/"><img src="/favicon.svg" alt="" width="28" height="28" /><span translate="no">Make</span><span className="sprout-brand-parent">The Children's Library</span></Link><p>Little books. Made for reading together.</p><a href="https://thechildrenslibrary.uk" target="_blank" rel="noopener">Book picks by age at The Children's Library</a><Link to="/guides/personalised-christmas-book">A personalised Christmas book <ArrowRight aria-hidden="true" /></Link><Link to="/app?mode=sign-in">Open your books <ArrowRight aria-hidden="true" /></Link><TraderDetails compact /></footer>
      </div>
    </>
  );
}
