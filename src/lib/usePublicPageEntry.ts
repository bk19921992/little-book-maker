import { useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// Run in the destination, after a lazy page has rendered its own heading.
// History traversal, fragments and in-place changes keep their scroll position.
export function usePublicPageEntry() {
  const { pathname, hash } = useLocation();
  const navigation = useNavigationType();

  useLayoutEffect(() => {
    if (navigation !== 'PUSH' || hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [navigation, pathname, hash]);
}
