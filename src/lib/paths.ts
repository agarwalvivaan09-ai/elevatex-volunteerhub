/** Base path the app is served from: "/" on Firebase Hosting, "/elevatex-volunteerhub/" on GitHub Pages. */
export const BASE = import.meta.env.BASE_URL;
export const LOGO = `${BASE}logo-icon.png`;
/** The Hub's full address, e.g. https://hub.elevate-x.in/ — used in emails and shared messages. */
export const hubUrl = (path = '') => new URL(BASE + path.replace(/^\//, ''), window.location.origin).href;
