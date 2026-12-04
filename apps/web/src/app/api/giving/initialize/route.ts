import { NextRequest, NextResponse } from "next/server";
import {
  getPaystackSecretKey,
  resolvePaystackSubaccount,
  sanitizeDonorText,
  SUPPORTED_GIVING_CURRENCIES,
} from "@/lib/paystack";
import { isHostedDeployment } from "@/lib/server-env";

export const dynamic = "force-dynamic";

// In-memory sliding-window IP rate limiter (mitigates card-testing bot abuse)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 6;
const ipRequestLog = new Map<string, number[]>();

function getClientIp(req: NextRequest): string {
  const nfIp = req.headers.get("x-nf-client-connection-ip");
  if (nfIp) return nfIp.trim();
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipRequestLog.get(ip) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipRequestLog.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipRequestLog.set(ip, timestamps);

  // Prevent unbounded growth across long-lived instances
  if (ipRequestLog.size > 1000) {
    for (const [key, list] of ipRequestLog.entries()) {
      if (list.every((ts) => now - ts >= RATE_LIMIT_WINDOW_MS)) {
        ipRequestLog.delete(key);
      }
    }
  }
  return false;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    if (isRateLimited(clientIp)) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many payment attempts. Please wait a minute before trying again.",
        },
        { status: 429 }
      );
    }

    const secretKey = getPaystackSecretKey();
    if (!secretKey) {
      const hosted = isHostedDeployment();
      console.error("[/api/giving/initialize] PAYSTACK_SECRET_KEY is missing. Hosted:", hosted);
      return NextResponse.json(
        {
          success: false,
          error: hosted
            ? "Online giving is awaiting Paystack configuration in Netlify Environment Variables (PAYSTACK_SECRET_KEY and PAYSTACK_SUBACCOUNT_*), followed by a redeploy."
            : "Online giving payment gateway is not configured locally. Add PAYSTACK_SECRET_KEY to apps/web/.env.local.",
        },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { success: false, error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const email = sanitizeDonorText(body.email, 160).toLowerCase();
    const donorName = sanitizeDonorText(body.donorName, 120);
    const rawCategory = sanitizeDonorText(body.category, 80);
    const country = sanitizeDonorText(body.country || "Nigeria", 80) || "Nigeria";
    const currencyInput = sanitizeDonorText(body.currency || "NGN", 10).toUpperCase();
    const amountNumber = Number(body.amount);

    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!donorName || donorName.length < 2) {
      return NextResponse.json(
        { success: false, error: "Please provide your full name." },
        { status: 400 }
      );
    }

    if (!rawCategory) {
      return NextResponse.json(
        { success: false, error: "Please select a giving category." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(amountNumber) || amountNumber < 100) {
      return NextResponse.json(
        { success: false, error: "Minimum online giving amount is 100." },
        { status: 400 }
      );
    }

    const currency = SUPPORTED_GIVING_CURRENCIES.includes(currencyInput as any)
      ? currencyInput
      : "NGN";

    // Strictly resolve Paystack Subaccount on server; client `subaccount` is never accepted.
    const { normalizedCategory, subaccount } = resolvePaystackSubaccount(rawCategory);
    const amountInLowestUnit = Math.round(amountNumber * 100);

    const requestOrigin =
      req.nextUrl.origin ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      "https://rccgchm.com";
    const callbackUrl = `${requestOrigin.replace(/\/$/, "")}/giving/verify`;

    const paystackPayload: Record<string, any> = {
      email,
      amount: amountInLowestUnit,
      currency,
      callback_url: callbackUrl,
      metadata: {
        donorName,
        donorEmail: email,
        category: normalizedCategory,
        country,
        resolvedSubaccount: subaccount || "PRIMARY",
      },
    };

    if (subaccount) {
      paystackPayload.subaccount = subaccount;
    }

    const paystackRes = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(paystackPayload),
    });

    const paystackJson = await paystackRes.json();

    if (!paystackRes.ok || !paystackJson?.status || !paystackJson?.data?.authorization_url) {
      console.error("[Paystack Initialize Error]:", paystackJson);
      return NextResponse.json(
        {
          success: false,
          error:
            paystackJson?.message ||
            "Unable to initialize payment checkout. Please try again.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      authorization_url: paystackJson.data.authorization_url,
      access_code: paystackJson.data.access_code,
      reference: paystackJson.data.reference,
    });
  } catch (error) {
    console.error("[/api/giving/initialize] Unexpected error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "An unexpected error occurred while initializing payment.",
      },
      { status: 500 }
    );
  }
}
