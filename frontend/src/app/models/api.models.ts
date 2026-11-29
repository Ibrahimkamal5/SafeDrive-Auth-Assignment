/**
 * Shapes shared by every endpoint (docs/API-CONTRACT.md, section 1).
 */

/** RFC 7807 error body returned by the API for every 4xx / 5xx response. */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  traceId?: string;
  /** Validation errors (400): one array of messages per field. */
  errors?: Record<string, string[]>;
}

/** One page of a server-side paged list. */
export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/** Query parameters every paged list accepts. */
export interface PagedQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
}
