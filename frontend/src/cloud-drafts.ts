import type { Language } from "./languages";

type SupabaseConfig = { url: string; publishableKey: string };

export function createCloudDrafts(config: SupabaseConfig, getToken: () => Promise<string | null>) {
  async function request(query: URLSearchParams, body?: string) {
    const token = await getToken();
    if (!token) throw new Error("Sign in again to use cloud drafts.");
    const url = new URL("/rest/v1/code_drafts", config.url);
    url.search = query.toString();
    const headers = new Headers({
      apikey: config.publishableKey,
      Authorization: `Bearer ${token}`,
    });
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      headers.set("Prefer", "resolution=merge-duplicates,missing=default,return=minimal");
    }
    const response = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body,
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Couldn’t reach your cloud draft. Your browser draft is still available.");
    return response;
  }

  return {
    async load(language: Language): Promise<string | null> {
      const response = await request(new URLSearchParams({ select: "code", language: `eq.${language}`, limit: "1" }));
      const drafts: { code: string }[] = await response.json();
      return drafts[0]?.code ?? null;
    },
    async save(language: Language, code: string) {
      await request(new URLSearchParams({
        columns: "owner_id,language,code",
        on_conflict: "owner_id,language",
      }), JSON.stringify({ language, code }));
    },
  };
}

export type CloudDrafts = ReturnType<typeof createCloudDrafts>;
