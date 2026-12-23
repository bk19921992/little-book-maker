import { BEDTIME_PATHS } from './publicPages.ts';
import { rootAuthDestination } from './authCallback.ts';
export const ANALYTICS_ORIGIN = 'https://make.thechildrenslibrary.uk';
// Public, content-only routes. Everything else (/app, auth callbacks, unknown
// paths) is treated as private and its events are dropped.
export const PUBLIC_PATHS = ['/', '/sample', '/guides/personalised-christmas-book', '/guides/personalised-birthday-book', ...BEDTIME_PATHS] as const;
// The only custom events allowed through the gate: the CTA click on each guide,
// fired on a public page. Everything else custom is dropped.
export const ALLOWED_CUSTOM_EVENTS = ['christmas-guide-cta', 'birthday-guide-cta'] as const;
type Event={type:string;url:string;name?:string};
// Match chooseHome's first decoded value before we discard the query.
// WebDriver checks and forced entry pages should never load the analytics client.
export function skipAnalytics(url: URL, webdriver = false): boolean {
  return webdriver || ((url.pathname === '/' || url.pathname === '/app') &&
    /^[A-D]$/.test(url.searchParams.get('home') ?? ''));
}
function publicPage(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.origin === ANALYTICS_ORIGIN && (PUBLIC_PATHS as readonly string[]).includes(url.pathname) &&
      !skipAnalytics(url) && !rootAuthDestination(url.pathname, url.search, url.hash);
  } catch {
    return false;
  }
}
// Vercel appends document.referrer AFTER beforeSend. The supported safe
// fallback is to DROP events with external/malformed referrers, not pretend
// returning a stripped object can redact them. This deliberately undercounts
// external entrances and is not a complete traffic report.
export function publicAnalyticsEvent(event:Event,currentUrl:string,referrer:string):{type:'pageview';url:string}|{type:'event';url:string;name:string}|null{
  if(!publicPage(event.url)||!publicPage(currentUrl))return null;
  if(referrer){try{const u=new URL(referrer);if(u.origin!==ANALYTICS_ORIGIN||u.search||u.hash||!(PUBLIC_PATHS as readonly string[]).includes(u.pathname))return null;}catch{return null}}
  if(event.type==='pageview')return{type:'pageview',url:ANALYTICS_ORIGIN+new URL(event.url).pathname};
  if(event.type==='event'&&event.name&&(ALLOWED_CUSTOM_EVENTS as readonly string[]).includes(event.name))return{type:'event',url:ANALYTICS_ORIGIN+new URL(event.url).pathname,name:event.name};
  return null;
}
