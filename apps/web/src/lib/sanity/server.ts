import { createClient } from "next-sanity";
import { getServerEnv } from "@/lib/server-env";

if (typeof window !== "undefined") {
  throw new Error("apps/web/src/lib/sanity/server.ts cannot be imported in browser code.");
}

const projectId =
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ||
  process.env.SANITY_STUDIO_PROJECT_ID ||
  "ct660z6u";

const dataset =
  process.env.NEXT_PUBLIC_SANITY_DATASET ||
  process.env.SANITY_STUDIO_DATASET ||
  "production";

const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION || "2024-01-01";

/**
 * Uncached read client for server-side verification and fresh Sanity queries.
 */
export const serverReadClient = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: false,
  perspective: "published",
});

/**
 * Authenticated Sanity write client strictly restricted to Server Actions and API Routes.
 * Never exposed to client components.
 */
export function getSanityWriteClient() {
  const token = getServerEnv("SANITY_API_WRITE_TOKEN");
  if (!token) {
    throw new Error(
      "SANITY_API_WRITE_TOKEN is not configured on the server. Add it to your environment variables."
    );
  }

  return createClient({
    projectId,
    dataset,
    apiVersion,
    token,
    useCdn: false,
  });
}
