const TOKEN_KEY = "runova.token.v1";
const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export const api = {
  token(): string { try { return localStorage.getItem(TOKEN_KEY) ?? ""; } catch { return ""; } },
  setToken(token: string) { try { localStorage.setItem(TOKEN_KEY, token); } catch { /* memory */ } },
  clearToken() { try { localStorage.removeItem(TOKEN_KEY); } catch { /* memory */ } },
  async request<T>(path: string, options: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (options.auth !== false && this.token()) headers.Authorization = `Bearer ${this.token()}`;
    const response = await fetch(`${API_BASE}/api${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const payload = await response.json().catch(() => ({})) as T & { error?: string };
    if (response.status === 401) {
      this.clearToken();
      try { localStorage.removeItem("runova.session.v1"); } catch { /* memory */ }
    }
    if (!response.ok) throw new Error(payload?.error ?? `Request failed (${response.status})`);
    return payload;
  },
  async lookupAccount(phoneOrCode: string): Promise<{ found: boolean; account?: { id: string; name: string; phone: string; signUpNo: string; roles: string[] } }> {
    if (this.token()) {
      try { return await this.request("/accounts/lookup", { method: "POST", body: { phoneOrCode } }); }
      catch { /* fall through to local mirror */ }
    }
    try {
      const response = await fetch(`${API_BASE}/api/accounts/lookup`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phoneOrCode }),
      });
      if (!response.ok) return { found: false };
      return await response.json() as { found: boolean; account?: { id: string; name: string; phone: string; signUpNo: string; roles: string[] } };
    } catch { return { found: false }; }
  },
  async pushData(data: unknown) {
    if (!this.token()) return false;
    try { await this.request("/data", { method: "PUT", body: { data } }); return true; }
    catch { return false; }
  },
  async pullData<T>(): Promise<T | null> {
    if (!this.token()) return null;
    try { const result = await this.request<{ data: T }>("/data"); return result.data; }
    catch { return null; }
  },
};
