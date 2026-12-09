let token: string | null = null;

export function setToken(nextToken: string | null): void {
  token = nextToken;
}

export function getToken(): string | null {
  return token;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`/day9-api${path}`, { ...init, headers });
  if (response.status === 401) {
    setToken(null);
    window.dispatchEvent(new Event("auth:expired"));
  }
  return response;
}
