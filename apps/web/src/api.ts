const TOKEN_KEY = 'dawood.token';

export class ApiError extends Error {
  readonly code?: string;
  readonly status: number;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function readError(body: unknown, status: number, fallback: string): ApiError {
  const record = body && typeof body === 'object' ? (body as { message?: unknown; code?: unknown }) : {};
  const rawMessage = record.message;
  const message = Array.isArray(rawMessage)
    ? rawMessage.filter((item) => typeof item === 'string').join(', ')
    : typeof rawMessage === 'string'
      ? rawMessage
      : fallback;
  const code = typeof record.code === 'string' ? record.code : undefined;
  return new ApiError(message || fallback, status, code);
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`/api/v1${path}`, { ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw readError(body, response.status, `Request failed (${response.status})`);
  }
  return body as T;
}

export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  return api<T>(path, { method: 'POST', body: form });
}

export async function apiDownload(path: string, fileName: string) {
  const headers = new Headers();
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`/api/v1${path}`, { headers });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw readError(body, response.status, `Download failed (${response.status})`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
