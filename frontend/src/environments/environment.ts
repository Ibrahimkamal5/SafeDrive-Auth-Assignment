/**
 * Production settings. The app is served from the same host as the API, so URLs stay relative.
 */
export const environment = {
  production: true,
  /** Prefix for every API call. Empty = same origin ("/api/...", "/uploads/..."). */
  apiBaseUrl: '',
};
