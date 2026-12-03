export type SupabaseEnvironment = {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
};

export function supabaseOrigin(value?: string) {
  try {
    const url = new URL(value?.trim() ?? "");
    const loopback = ["localhost", "127.0.0.1"].includes(url.hostname);
    if ((url.protocol === "https:" || (url.protocol === "http:" && loopback))
      && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash
      && /^[a-z0-9.-]+$/i.test(url.hostname)) {
      return url.origin;
    }
  } catch {
    return null;
  }
  return null;
}

export function publicSupabaseConfig(env: SupabaseEnvironment) {
  const url = supabaseOrigin(env.SUPABASE_URL);
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim();
  return url && publishableKey && /^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)
    ? { url, publishableKey }
    : null;
}
