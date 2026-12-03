import { getSanityWriteClient } from "@/lib/sanity/server";
import { getServerEnv } from "@/lib/server-env";

if (typeof window !== "undefined") {
  throw new Error("apps/web/src/lib/paystack.ts is strictly server-only.");
}

export function getPaystackSecretKey(): string | undefined {
  return getServerEnv("PAYSTACK_SECRET_KEY");
}

export const SUPPORTED_GIVING_CURRENCIES = ["NGN", "USD", "GBP", "EUR", "CAD"] as const;
export type SupportedGivingCurrency = (typeof SUPPORTED_GIVING_CURRENCIES)[number];

function isValidSubaccountCode(code?: string): code is string {
  return Boolean(code && /^ACCT_[a-zA-Z0-9]+$/.test(code.trim()));
}

/**
 * Strictly maps validated giving categories on the server to Paystack Subaccounts (`ACCT_...`)
 * configured via server-only environment variables:
 * - PAYSTACK_SUBACCOUNT_OFFERING   -> Offering, Tithes, Thanksgiving
 * - PAYSTACK_SUBACCOUNT_WELFARE    -> Welfare & Benevolence
 * - PAYSTACK_SUBACCOUNT_PROJECT    -> Special Project (Next Level Cathedral)
 * - PAYSTACK_SUBACCOUNT_WOMEN      -> Good Women Fellowship
 * - PAYSTACK_SUBACCOUNT_MEN        -> Men's Fellowship
 * - PAYSTACK_SUBACCOUNT_CONFERENCE -> Destiny Conference
 *
 * Never trusts subaccount codes from client payloads.
 */
export function resolvePaystackSubaccount(rawCategory: string): {
  normalizedCategory: string;
  subaccount?: string;
} {
  const normalized = (rawCategory || "").trim().toLowerCase();

  // 1. Offering, Tithes, Thanksgiving -> PAYSTACK_SUBACCOUNT_OFFERING
  if (normalized === "offering" || normalized === "tithe" || normalized === "tithes" || normalized === "thanksgiving") {
    const code = getServerEnv("PAYSTACK_SUBACCOUNT_OFFERING");
    const normalizedCategory =
      normalized === "offering"
        ? "Offering"
        : normalized === "thanksgiving"
        ? "Thanksgiving"
        : "Tithes";
    return {
      normalizedCategory,
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  // 2. Welfare & Benevolence -> PAYSTACK_SUBACCOUNT_WELFARE
  if (normalized === "welfare" || normalized === "welfare & benevolence") {
    const code = getServerEnv("PAYSTACK_SUBACCOUNT_WELFARE");
    return {
      normalizedCategory: "Welfare & Benevolence",
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  // 3. Special Project (Next Level Cathedral) -> PAYSTACK_SUBACCOUNT_PROJECT
  if (
    normalized === "project" ||
    normalized === "special project" ||
    normalized === "cathedral project" ||
    normalized === "next level cathedral project" ||
    normalized === "special project (next level cathedral)"
  ) {
    const code = getServerEnv("PAYSTACK_SUBACCOUNT_PROJECT");
    return {
      normalizedCategory: "Special Project (Next Level Cathedral)",
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  // 4. Good Women Fellowship -> PAYSTACK_SUBACCOUNT_WOMEN
  if (
    normalized === "women" ||
    normalized === "good women fellowship" ||
    normalized === "good women's fellowship"
  ) {
    const code = getServerEnv("PAYSTACK_SUBACCOUNT_WOMEN");
    return {
      normalizedCategory: "Good Women Fellowship",
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  // 5. Men's Fellowship -> PAYSTACK_SUBACCOUNT_MEN
  if (
    normalized === "men" ||
    normalized === "men's fellowship" ||
    normalized === "mens fellowship"
  ) {
    const code = getServerEnv("PAYSTACK_SUBACCOUNT_MEN");
    return {
      normalizedCategory: "Men's Fellowship",
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  // 6. Destiny Conference -> PAYSTACK_SUBACCOUNT_CONFERENCE
  if (normalized === "conference" || normalized === "destiny conference") {
    const code = getServerEnv("PAYSTACK_SUBACCOUNT_CONFERENCE");
    return {
      normalizedCategory: "Destiny Conference",
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  // Fallback for any other category cleanly settles into primary Paystack settlement account
  return {
    normalizedCategory: rawCategory.trim() || "General Giving",
    subaccount: undefined,
  };
}

/**
 * Strips HTML angle brackets, control characters, and trims length to mitigate injection.
 */
export function sanitizeDonorText(input: unknown, maxLen = 120): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[<>`]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

/**
 * Idempotently persists a Paystack-verified donation into Sanity Content Lake.
 * Retried webhooks or duplicate callback hits never create duplicate donation records.
 */
export async function recordVerifiedDonationToSanity(
  txData: any,
  verifiedVia: "webhook" | "callback"
): Promise<{ alreadyExists: boolean; id?: string; skippedReason?: string }> {
  const reference = sanitizeDonorText(txData?.reference, 100);
  if (!reference) {
    return { alreadyExists: false, skippedReason: "Missing transaction reference" };
  }

  if (!getServerEnv("SANITY_API_WRITE_TOKEN")) {
    console.warn("[Paystack] SANITY_API_WRITE_TOKEN missing; skipping donation log.");
    return { alreadyExists: false, skippedReason: "Missing SANITY_API_WRITE_TOKEN" };
  }

  const writeClient = getSanityWriteClient();

  // Enforce strict idempotency before creating a document
  const existingId = await writeClient.fetch<string | null>(
    `*[_type == "donation" && reference == $ref][0]._id`,
    { ref: reference }
  );

  if (existingId) {
    return { alreadyExists: true, id: existingId };
  }

  const metadata = txData?.metadata && typeof txData.metadata === "object" ? txData.metadata : {};
  const donorName =
    sanitizeDonorText(
      metadata.donorName ||
        [txData?.customer?.first_name, txData?.customer?.last_name].filter(Boolean).join(" ") ||
        "Online Donor",
      120
    ) || "Online Donor";

  const donorEmail =
    sanitizeDonorText(txData?.customer?.email || metadata.donorEmail || "", 160) || "";

  const category =
    sanitizeDonorText(metadata.category || "General Giving", 80) || "General Giving";

  const subaccountCode =
    sanitizeDonorText(
      txData?.subaccount?.subaccount_code ||
        metadata.resolvedSubaccount ||
        "PRIMARY",
      60
    ) || "PRIMARY";

  const deterministicId = `donation-${reference.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

  const doc = {
    _id: deterministicId,
    _type: "donation",
    reference,
    donorName,
    donorEmail,
    amount: Number(txData?.amount || 0) / 100,
    currency: sanitizeDonorText(txData?.currency || "NGN", 10) || "NGN",
    category,
    subaccountCode,
    country: sanitizeDonorText(metadata.country || "Nigeria", 80) || "Nigeria",
    channel: sanitizeDonorText(txData?.channel || "card", 40) || "card",
    status: sanitizeDonorText(txData?.status || "success", 30) || "success",
    paidAt: txData?.paid_at || txData?.transaction_date || new Date().toISOString(),
    verifiedVia,
  };

  const created = await writeClient.createIfNotExists(doc);
  return { alreadyExists: false, id: created._id };
}
