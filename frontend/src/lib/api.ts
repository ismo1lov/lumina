let API = import.meta.env.VITE_API_URL || "https://lumina-backend-c2wd.onrender.com/api";
if (!API.endsWith("/api")) API = `${API.replace(/\/+$/, "")}/api`;
export const API_BASE = API.replace(/\/api\/?$/, "");

function getToken(): string | null {
  // Admin sessions are kept separate from customer sessions so admin
  // credentials are never used for customer-facing requests.
  const path = typeof window !== "undefined" ? window.location.pathname : "";
  const adminArea = path.startsWith("/admin") || path.startsWith("/products/edit");
  return localStorage.getItem(adminArea ? "lumina-admin-token" : "lumina-token");
}

/** Error thrown for non-2xx responses, keeping the status and JSON payload. */
export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;

  constructor(message: string, status: number, data: Record<string, unknown>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({ error: "Request failed" }))) as Record<
      string,
      unknown
    >;
    throw new ApiError(String(err.error || `HTTP ${res.status}`), res.status, err);
  }

  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string, body?: unknown) => request<T>("DELETE", path, body),
};
