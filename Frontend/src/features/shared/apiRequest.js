// One small fetch helper for the Statements and Gmail Sync APIs: it adds the Accesstoken
// header, reads the body as JSON, and turns every failure (including the ones the server
// sends with HTTP 200) into an ApiError. Each API module then checks its own success format.

export class ApiError extends Error {
  constructor(message, code = "500") {
    super(message);
    this.name = "ApiError";
    this.code = String(code);
  }
}

/** Code 010: the login token is missing or expired, so the user has to sign in again. */
export const isSessionError = (error) => error?.code === "010";

export const SESSION_MESSAGE = "Your session has expired. Please sign in again.";

const parseBody = (text) => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/**
 * @param {string} path           e.g. "statement/getStatements"
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {object} [options.query]    added to the URL, empty values left out
 * @param {object} [options.json]     sent as a JSON body
 * @param {FormData} [options.form]   sent as multipart (the browser sets the header)
 * @param {number} [options.timeoutMs]
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<any>} the parsed body (an object, an array or null)
 */
export const apiRequest = async (
  path,
  { method = "GET", query, json, form, timeoutMs = 30000, signal } = {}
) => {
  const token = localStorage.getItem("token");
  if (!token) throw new ApiError(SESSION_MESSAGE, "010");

  const params = new URLSearchParams();
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  });
  const url = `/api/${path}${params.toString() ? `?${params}` : ""}`;

  const headers = { Accesstoken: token };
  if (json !== undefined) headers["Content-Type"] = "application/json";

  const timer = new AbortController();
  const timeout = setTimeout(() => timer.abort(), timeoutMs);
  signal?.addEventListener("abort", () => timer.abort(), { once: true });

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: json !== undefined ? JSON.stringify(json) : form,
      signal: timer.signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error; // the caller cancelled: let it handle that quietly
    throw new ApiError(
      error?.name === "AbortError"
        ? "The server took too long to answer. Please try again."
        : "Couldn't reach the server. Check your connection and try again.",
      "network"
    );
  } finally {
    clearTimeout(timeout);
  }

  const data = parseBody(await res.text());
  if (!res.ok && !(data && typeof data === "object")) {
    throw new ApiError(`The server returned an error (${res.status}).`, String(res.status));
  }
  if (data && typeof data === "object" && String(data.code ?? "") === "010") {
    throw new ApiError(SESSION_MESSAGE, "010");
  }
  return data;
};
