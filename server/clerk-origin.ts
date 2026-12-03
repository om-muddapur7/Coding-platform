export function clerkFrontendOrigin(key?: string) {
  if (!key || !/^pk_(test|live)_[A-Za-z0-9+/=]+$/.test(key)) return null;
  try {
    const host = atob(key.replace(/^pk_(test|live)_/, ""));
    if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]+\$$/i.test(host)) return null;
    return "https://" + host.slice(0, -1).toLowerCase();
  } catch {
    return null;
  }
}
