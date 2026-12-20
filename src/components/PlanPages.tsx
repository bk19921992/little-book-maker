import type { StoryOutline } from '../types';

export function PlanPages({ plan }: { plan: StoryOutline }) {
  return (
    <section className="make-plan-pages" aria-labelledby="plan-pages-title">
      <header>
        <h2 id="plan-pages-title">Page by page</h2>
        <span>{plan.pages.length} pages</span>
      </header>
      <ol>
        {plan.pages.map(page => {
          const chapter = plan.chapters?.find(item => item.startPage === page.page);
          return (
            <li key={page.page}>
              {chapter && <h3>Chapter {chapter.number} · {chapter.title}</h3>}
              <span className="plan-folio"><span className="sr-only">Page </span>{page.page}</span>
              <p>{page.visualBrief}</p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
