/** Public GA4 measurement ID. The root document owns this tag on every route. */
export const GOOGLE_ANALYTICS_ID = "G-6RWGTJR8LM";

// GA4 Enhanced Measurement tracks History API navigation. Keep one config call:
// adding a second router page_view emitter would double-count those navigations.
export const googleAnalyticsBootstrap = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
try {
  window['ga-disable-${GOOGLE_ANALYTICS_ID}'] =
    !['trendxee.com', 'www.trendxee.com'].includes(window.location.hostname) ||
    window.localStorage.getItem('trendxee:analytics') === 'off';
} catch (e) {
  window['ga-disable-${GOOGLE_ANALYTICS_ID}'] = true;
}
gtag('js', new Date());
gtag('config', '${GOOGLE_ANALYTICS_ID}', {
  allow_google_signals: false,
  allow_ad_personalization_signals: false
});
`;

/** How one search's first page of results came back, for the search_results event. */
export type SearchResultsEvent = {
  term: string;
  totalPieces: number;
  totalBrands: number;
  relaxed: boolean;
  corrected: boolean;
  fallback: boolean;
  missing: boolean;
  notCarried: boolean;
};

/**
 * A search term as sent to GA: anything that looks like an email address, or a phone or card number (seven or
 * more digits, spaces and dashes allowed), is replaced, so a pasted contact detail never leaves the page.
 */
export function redactSearchTerm(term: unknown) {
  return String(term)
    .replace(/\S+@\S+/g, "[redacted]")
    .replace(/\+?\d[\d\s().-]*\d/g, (run) => (run.replace(/\D/g, "").length >= 7 ? "[redacted]" : run))
    .slice(0, 100);
}

/**
 * One search_results event per settled search, so searches that find nothing, or only find something after
 * a correction or a stand-in, show up in GA4. Not a page view. The bootstrap above already turns GA off
 * away from trendxee.com and for visitors who opted out, so this only needs gtag to exist.
 */
export function trackSearchResults(event: SearchResultsEvent) {
  if (typeof window === "undefined") return;
  const gtag = (window as Window & { gtag?: unknown }).gtag;
  if (typeof gtag !== "function") return;
  try {
    gtag("event", "search_results", {
      search_term: redactSearchTerm(event.term),
      total_pieces: Number(event.totalPieces) || 0,
      total_brands: Number(event.totalBrands) || 0,
      relaxed: event.relaxed === true,
      corrected: event.corrected === true,
      fallback: event.fallback === true,
      missing: event.missing === true,
      not_carried: event.notCarried === true,
    });
  } catch {
    // Analytics never breaks search.
  }
}

/**
 * partnership_enquiry_submitted, once per enquiry the server accepted. Only the interest and the budget band go to
 * GA, never names, emails, websites or handles. The bootstrap above already turns GA off for visitors who opted out.
 */
export function trackPartnerEnquiry(interest: string, budget: string) {
  if (typeof window === "undefined") return;
  const gtag = (window as Window & { gtag?: unknown }).gtag;
  if (typeof gtag !== "function") return;
  try {
    gtag("event", "partnership_enquiry_submitted", {
      interest: String(interest).slice(0, 40),
      budget_band: String(budget || "not_given").slice(0, 40),
    });
  } catch {
    // Analytics never breaks the form.
  }
}
