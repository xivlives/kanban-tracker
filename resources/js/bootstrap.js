import axios from 'axios';

window.axios = axios;

window.axios.defaults.headers.common['X-Requested-With'] = 'XMLHttpRequest';

/*
 * Recovering from a 419 anywhere in the app.
 *
 * Sessions are stored in the database and live for SESSION_LIFETIME minutes. A tab
 * left open longer than that still holds its XSRF-TOKEN cookie, so the next save
 * sends a token the server no longer knows: Laravel answers 419 "Page Expired".
 * Reloading appears to fix it because the remember-me cookie quietly signs the user
 * back in — which is why the session looks alive and no login screen ever appears.
 *
 * Inertia imports this same default axios instance, so one interceptor covers every
 * write in the app (tasks, reports, settings, anything added later) rather than each
 * form having to handle it. On a 419 we fetch a fresh token and replay the request
 * once; the user sees their save go through.
 */
const CSRF_URL = '/csrf-token';

let pendingRefresh = null;

/** One token fetch at a time, however many requests failed together. */
function refreshCsrfToken() {
    pendingRefresh ??= axios
        .get(CSRF_URL)
        .then(({ data }) => data)
        .finally(() => { pendingRefresh = null; });

    return pendingRefresh;
}

function toast(message) {
    window.dispatchEvent(new CustomEvent('trac:toast', { detail: { type: 'error', message } }));
}

axios.interceptors.response.use(null, async (error) => {
    const { config, response } = error;

    // Not an expired token, already replayed, or the refresh call itself: leave it alone.
    if (response?.status !== 419 || !config || config.csrfReplayed || config.url?.includes(CSRF_URL)) {
        return Promise.reject(error);
    }

    let fresh;
    try {
        fresh = await refreshCsrfToken();
    } catch {
        toast('We could not reach the server to refresh your session. Please check your connection and try again.');
        return Promise.reject(error);
    }

    if (!fresh?.authenticated) {
        toast('You have been signed out. Open the page again in a new tab to sign in, so you do not lose what is on this one.');
        return Promise.reject(error);
    }

    // config.headers is an AxiosHeaders instance, not a plain object — flatten it first.
    const headers = typeof config.headers?.toJSON === 'function' ? config.headers.toJSON() : { ...config.headers };
    headers['X-CSRF-TOKEN'] = fresh.token;
    headers['X-XSRF-TOKEN'] = fresh.token;

    config.csrfReplayed = true;
    config.headers = headers;

    try {
        return await axios(config);
    } catch (retryError) {
        if (retryError?.response?.status === 419) {
            toast('Your session had expired and we could not save that. Please try again.');
        }
        return Promise.reject(retryError);
    }
});
