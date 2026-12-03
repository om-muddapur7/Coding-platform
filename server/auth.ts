import { createClerkClient } from "@clerk/backend";
import { clerkFrontendOrigin } from "./clerk-origin.js";

export type AuthEnvironment = {
  CLERK_PUBLISHABLE_KEY?: string;
  CLERK_SECRET_KEY?: string;
  CLERK_ALLOWED_ORIGINS?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
};

export function publishableKey(env: AuthEnvironment) {
  const key = env.CLERK_PUBLISHABLE_KEY?.trim();
  const secret = env.CLERK_SECRET_KEY?.trim();
  const mode = key?.startsWith("pk_live_") ? "live" : "test";
  return key && clerkFrontendOrigin(key) && secret?.startsWith(`sk_${mode}_`) ? key : null;
}

function allowedOrigins(env: AuthEnvironment) {
  if (env.CLERK_ALLOWED_ORIGINS) {
    return env.CLERK_ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean);
  }
  const deploymentHosts = [env.VERCEL_PROJECT_PRODUCTION_URL, env.VERCEL_URL, env.VERCEL_BRANCH_URL].filter(Boolean);
  return deploymentHosts.length
    ? deploymentHosts.map((host) => "https://" + host)
    : ["http://127.0.0.1:3000", "http://localhost:3000"];
}

export async function hasClerkSession(request: Request, env: AuthEnvironment): Promise<boolean> {
  const key = publishableKey(env);
  const authHeader = request.headers.get("Authorization");
  const origin = new URL(request.url).origin;
  if (!key || !authHeader?.startsWith("Bearer ") || !allowedOrigins(env).includes(origin)) return false;

  try {
    const client = createClerkClient({
      publishableKey: key,
      secretKey: env.CLERK_SECRET_KEY?.trim(),
      telemetry: { disabled: true },
    });
    const state = await client.authenticateRequest(request, {
      acceptsToken: "session_token",
      authorizedParties: [origin],
    });
    const auth = state.toAuth();
    return auth.isAuthenticated && Boolean(auth.userId) && auth.sessionClaims.azp === origin;
  } catch (error) {
    console.error("Clerk session verification failed", error instanceof Error ? error.name : "Unknown error");
    return false;
  }
}
