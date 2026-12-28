/**
 * A preview build (`VITE_PREVIEW=1`) plays pretend ads and purchases so the whole
 * flow can be tried in a browser. Substituted at build time, so a normal build
 * doesn't contain it.
 */
export const PREVIEW = import.meta.env.VITE_PREVIEW === '1';
