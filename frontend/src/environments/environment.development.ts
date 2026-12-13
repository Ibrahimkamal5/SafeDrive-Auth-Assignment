/**
 * Development settings (`ng serve`). Requests to /api, /uploads, /openapi, /hangfire and /hubs are forwarded to
 * https://localhost:7001 by proxy.conf.json, so the browser never needs CORS or the API certificate.
 */
export const environment = {
  production: false,
  apiBaseUrl: '',
};
