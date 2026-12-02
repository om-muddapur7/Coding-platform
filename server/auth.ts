import { Auth, type AuthConfig } from "@auth/core";
import GitHub from "@auth/core/providers/github";

export type AuthEnvironment = {
  AUTH_URL?: string;
  AUTH_SECRET?: string;
  AUTH_GITHUB_ID?: string;
  AUTH_GITHUB_SECRET?: string;
  AUTH_GITHUB_ALLOWED_USERS?: string;
};
export type User = { name: string };
const basePath = "/api/auth";

function isAllowed(login: string, env: AuthEnvironment) {
  const allowed = env.AUTH_GITHUB_ALLOWED_USERS?.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
  return !allowed?.length || allowed.includes(login.toLowerCase());
}

function authConfig(request: Request, env: AuthEnvironment): AuthConfig | null {
  if (!env.AUTH_URL || !env.AUTH_SECRET || env.AUTH_SECRET.length < 32 || !env.AUTH_GITHUB_ID || !env.AUTH_GITHUB_SECRET) {
    return null;
  }
  let origin: URL;
  try {
    origin = new URL(env.AUTH_URL);
  } catch {
    return null;
  }
  const loopback = ["localhost", "127.0.0.1"].includes(origin.hostname);
  if ((origin.protocol !== "https:" && !(origin.protocol === "http:" && loopback))
      || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash
      || new URL(request.url).origin !== origin.origin) {
    return null;
  }
  return {
    basePath,
    trustHost: true,
    secret: env.AUTH_SECRET,
    useSecureCookies: origin.protocol === "https:",
    session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
    providers: [GitHub({
      clientId: env.AUTH_GITHUB_ID,
      clientSecret: env.AUTH_GITHUB_SECRET,
      checks: ["pkce", "state"],
      authorization: { params: { scope: "read:user" } },
      userinfo: "https://api.github.com/user",
      profile: (profile) => ({
        id: String(profile.id),
        name: profile.login,
      }),
    })],
    callbacks: {
      signIn: ({ user }) => Boolean(user.name && isAllowed(user.name, env)),
      redirect: ({ baseUrl }) => baseUrl,
    },
    pages: { error: "/" },
  };
}

export function authReady(request: Request, env: AuthEnvironment) {
  return Boolean(authConfig(request, env));
}

export async function authHandler(request: Request, env: AuthEnvironment) {
  const config = authConfig(request, env);
  if (!config) return new Response("GitHub sign-in is unavailable on this URL.", { status: 503 });
  return Auth(request, config);
}

export async function readUser(request: Request, env: AuthEnvironment): Promise<User | null> {
  const config = authConfig(request, env);
  const cookie = request.headers.get("Cookie");
  if (!config || !cookie) return null;
  const sessionRequest = new Request(new URL(basePath + "/session", request.url), { headers: { Cookie: cookie } });
  const response = await Auth(sessionRequest, config);
  if (!response.ok) return null;
  const session = await response.json();
  const name = session?.user?.name;
  return typeof name === "string" && name && isAllowed(name, env) ? { name } : null;
}
