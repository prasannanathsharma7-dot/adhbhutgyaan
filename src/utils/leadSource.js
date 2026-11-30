// First-touch lead attribution that survives in-site navigation: remembers the landing
// utm_* / external referrer for this tab (sessionStorage), because the query string is gone
// by the time a visitor from the Instagram bio link reaches /booking. Nothing leaves the
// browser except together with a submitted booking.

const KEY = 'ag_first_touch';

function readStored() {
    try {
        const raw = window.sessionStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null; // storage blocked (private mode / in-app browser) - fall back to the live URL
    }
}

/** Call once at app start (client only). */
export function captureFirstTouch() {
    if (typeof window === 'undefined') return;
    try {
        const params = new URLSearchParams(window.location.search);
        const utmSource = (params.get('utm_source') || '').slice(0, 100);

        // A utm_source on the URL is a fresh campaign click and always wins; otherwise the
        // first touch of this tab is kept.
        if (!utmSource && readStored()) return;

        let referrerHost = '';
        try {
            const host = document.referrer ? new URL(document.referrer).hostname : '';
            if (host && host !== window.location.hostname) referrerHost = host;
        } catch { /* ignore malformed referrers */ }

        // A plain direct landing has nothing worth remembering.
        if (!utmSource && !referrerHost) return;

        window.sessionStorage.setItem(KEY, JSON.stringify({
            utmSource,
            utmMedium: (params.get('utm_medium') || '').slice(0, 100),
            utmCampaign: (params.get('utm_campaign') || '').slice(0, 150),
            referrerHost,
            landingPath: `${window.location.pathname}${window.location.search}`.slice(0, 500),
        }));
    } catch { /* never let attribution break the page */ }
}

/** The remembered first touch for this tab, or null. */
export function getFirstTouch() {
    if (typeof window === 'undefined') return null;
    return readStored();
}

/**
 * Lead attribution sent with a booking: the live URL first, then the remembered first touch
 * (the query string is gone once the visitor has navigated from the landing page to /booking).
 */
export function getLeadAttribution() {
    if (typeof window === 'undefined') return { source: 'website' };

    const params = new URLSearchParams(window.location.search);
    const touch = readStored() || {};
    const utmSource = params.get('utm_source') || touch.utmSource || '';
    let referrerHost = touch.referrerHost || '';
    if (!referrerHost) {
        try {
            referrerHost = document.referrer ? new URL(document.referrer).hostname : '';
        } catch { /* ignore malformed referrers */ }
    }

    return {
        source: utmSource || referrerHost || 'direct',
        utmSource,
        utmMedium: params.get('utm_medium') || touch.utmMedium || '',
        utmCampaign: params.get('utm_campaign') || touch.utmCampaign || '',
        landingPath: touch.landingPath || `${window.location.pathname}${window.location.search}`,
        referrerHost,
    };
}
