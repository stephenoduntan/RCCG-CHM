import { getSanityWriteClient } from "@/lib/sanity/server";

if (typeof window !== "undefined") {
  throw new Error("apps/web/src/lib/paystack.ts is strictly server-only.");
}

export const SUPPORTED_GIVING_CURRENCIES = ["NGN", "USD", "GBP", "EUR", "CAD"] as const;
export type SupportedGivingCurrency = (typeof SUPPORTED_GIVING_CURRENCIES)[number];

function isValidSubaccountCode(code?: string): code is string {
  return Boolean(code && /^ACCT_[a-zA-Z0-9]+$/.test(code.trim()));
}

/**
 * Strictly maps validated giving category slugs on the server to Paystack Subaccounts (`ACCT_...`)
 * configured via server-only environment variables.
 * Never trusts subaccount codes from client payloads.
 */
export function resolvePaystackSubaccount(rawCategory: string): {
  normalizedCategory: string;
  subaccount?: string;
} {
  const normalized = (rawCategory || "").trim().toLowerCase();

  if (normalized === "offering") {
    const code = process.env.PAYSTACK_SUBACCOUNT_OFFERING;
    return {
      normalizedCategory: "Offering",
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  if (normalized === "tithe") {
    const code = process.env.PAYSTACK_SUBACCOUNT_TITHE;
    return {
      normalizedCategory: "Tithe",
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  if (
    normalized === "project" ||
    normalized === "special project" ||
    normalized === "cathedral project" ||
    normalized === "next level cathedral project"
  ) {
    const code = process.env.PAYSTACK_SUBACCOUNT_PROJECT;
    return {
      normalizedCategory: "Special Project",
      subaccount: isValidSubaccountCode(code) ? code.trim() : undefined,
    };
  }

  // Fallback for Thanksgiving, Destiny Conference, Welfare, Fellowships, etc.
  // Cleanly settles into the primary Paystack settlement account.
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

  if (!process.env.SANITY_API_WRITE_TOKEN) {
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
