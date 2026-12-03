import fs from "fs";
import path from "path";

if (typeof window !== "undefined") {
  throw new Error("apps/web/src/lib/server-env.ts cannot be imported in browser code.");
}

function parseEnvFile(filePath: string): Record<string, string> {
  const parsed: Record<string, string> = {};
  try {
    if (!fs.existsSync(filePath)) return parsed;
    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const trimmedLine = rawLine.trim();
      if (!trimmedLine || trimmedLine.startsWith("#")) continue;

      const eqIndex = trimmedLine.indexOf("=");
      if (eqIndex <= 0) continue;

      let key = trimmedLine.slice(0, eqIndex).trim();
      if (key.startsWith("export ")) {
        key = key.slice("export ".length).trim();
      }
      if (!key) continue;

      let value = trimmedLine.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
        (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
      ) {
        value = value.slice(1, -1);
      }

      if (value) {
        parsed[key] = value;
      }
    }
  } catch {
    // Ignore read errors in serverless/read-only runtimes where .env files do not exist
  }
  return parsed;
}

/**
 * Resolves a server-only environment variable.
 * Checks `process.env` first, then falls back to `.env.local` / `.env` across monorepo paths
 * so un-restarted local dev servers or cwd mismatches still resolve configured credentials.
 */
export function getServerEnv(key: string): string | undefined {
  const direct = process.env[key]?.trim();
  if (direct) return direct;

  const cwd = process.cwd();
  const candidateFiles = [
    path.resolve(cwd, ".env.local"),
    path.resolve(cwd, "apps/web/.env.local"),
    path.resolve(cwd, "../../.env.local"),
    path.resolve(cwd, ".env"),
    path.resolve(cwd, "apps/web/.env"),
  ];

  for (const filePath of candidateFiles) {
    const entries = parseEnvFile(filePath);
    for (const [k, v] of Object.entries(entries)) {
      if (!process.env[k]?.trim() && v) {
        process.env[k] = v;
      }
    }
    if (entries[key]?.trim()) {
      return entries[key].trim();
    }
  }

  return undefined;
}

export function isHostedDeployment(): boolean {
  return Boolean(
    process.env.NETLIFY ||
      process.env.SITE_ID ||
      process.env.DEPLOY_ID ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.VERCEL
  );
}
