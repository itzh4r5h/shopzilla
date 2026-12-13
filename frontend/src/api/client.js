import axios from "axios";
import { isMockMode, mockAdapter } from "../mocks/mock-adapter";

/**
 * One axios instance for the whole app (backend/docs/api-guide.md).
 *
 * - Same origin: `/api/v1`. In dev, Vite proxies `/api` to the backend, so the
 *   CSRF origin check and the SameSite=Lax cookie both work.
 * - Every response is `{ data, message, isError }`; callers get `{ data, message }`.
 * - Every failure becomes an `ApiError` with the server's message, the status
 *   and, on 429, the seconds to wait.
 * - Mock mode (`npm run dev:mock`) answers from src/mocks, never the network.
 */
export class ApiError extends Error {
  constructor(message, status = 0, retryAfter = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const http = axios.create({
  baseURL: "/api/v1/",
  withCredentials: true,
  ...(isMockMode ? { adapter: mockAdapter } : {}),
});

http.interceptors.response.use(
  (res) => ({ data: res.data?.data ?? null, message: res.data?.message ?? null }),
  (err) => {
    const res = err.response;
    if (!res) {
      throw new ApiError("can't reach shopzilla right now, check your connection", 0);
    }
    const retry = Number(res.headers?.["retry-after"]) || null;
    throw new ApiError(res.data?.message || "something went wrong, please try again", res.status, retry);
  }
);

/** Path helper: drops empty params so `?q=&page=` never reaches the API. */
const query = (params = {}) => {
  const out = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  }
  return out;
};

export const get = (url, params, config) => http.get(url, { params: query(params), ...config });
export const post = (url, body, config) => http.post(url, body, config);
export const patch = (url, body, config) => http.patch(url, body, config);
export const del = (url, config) => http.delete(url, config);
