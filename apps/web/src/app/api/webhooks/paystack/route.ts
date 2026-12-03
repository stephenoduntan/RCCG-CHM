import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getPaystackSecretKey, recordVerifiedDonationToSanity } from "@/lib/paystack";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const secretKey = getPaystackSecretKey();
    if (!secretKey) {
      return NextResponse.json(
        { success: false, error: "Paystack secret not configured" },
        { status: 500 }
      );
    }

    const signature = req.headers.get("x-paystack-signature");
    const rawBody = await req.text();

    if (!signature || !rawBody) {
      return NextResponse.json(
        { success: false, error: "Missing signature or payload" },
        { status: 401 }
      );
    }

    const expectedHex = crypto
      .createHmac("sha512", secretKey)
      .update(rawBody)
      .digest("hex");

    const sigBuffer = Buffer.from(signature, "utf8");
    const expectedBuffer = Buffer.from(expectedHex, "utf8");

    if (
      sigBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody);

    if (payload?.event === "charge.success" && payload?.data) {
      const result = await recordVerifiedDonationToSanity(payload.data, "webhook");
      revalidatePath("/management");
      return NextResponse.json({
        success: true,
        event: payload.event,
        alreadyExists: result.alreadyExists,
        id: result.id,
      });
    }

    return NextResponse.json({ success: true, ignored: true });
  } catch (error) {
    console.error("[/api/webhooks/paystack] Error:", error);
    return NextResponse.json(
      { success: false, error: "Webhook processing error" },
      { status: 500 }
    );
  }
}
