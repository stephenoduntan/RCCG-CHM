import Link from "next/link";
import { CheckCircle2, XCircle, ArrowLeft, Heart } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { getPaystackSecretKey, recordVerifiedDonationToSanity } from "@/lib/paystack";

export const dynamic = "force-dynamic";

interface VerifyPageProps {
  searchParams: Promise<{ reference?: string; trxref?: string }>;
}

export default async function GivingVerifyPage({ searchParams }: VerifyPageProps) {
  const params = await searchParams;
  const reference = (params.reference || params.trxref || "").trim();

  let status: "success" | "failed" | "error" = "error";
  let errorMessage = "No transaction reference was provided.";
  let txDetails: {
    reference: string;
    donorName: string;
    donorEmail: string;
    amount: number;
    currency: string;
    category: string;
    paidAt: string;
  } | null = null;

  if (reference) {
    const secretKey = getPaystackSecretKey();
    if (!secretKey) {
      errorMessage = "Server verification key is not configured.";
    } else {
      try {
        const res = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${secretKey}`,
            },
            cache: "no-store",
          }
        );

        const json = await res.json();
        const tx = json?.data;

        if (res.ok && json?.status && tx?.status === "success") {
          status = "success";
          await recordVerifiedDonationToSanity(tx, "callback");
          const metadata = tx.metadata && typeof tx.metadata === "object" ? tx.metadata : {};
          txDetails = {
            reference: tx.reference || reference,
            donorName:
              metadata.donorName ||
              [tx.customer?.first_name, tx.customer?.last_name].filter(Boolean).join(" ") ||
              "Valued Partner",
            donorEmail: tx.customer?.email || metadata.donorEmail || "",
            amount: Number(tx.amount || 0) / 100,
            currency: tx.currency || "NGN",
            category: metadata.category || "Online Giving",
            paidAt: tx.paid_at || tx.transaction_date || new Date().toISOString(),
          };
        } else {
          status = "failed";
          errorMessage =
            tx?.gateway_response ||
            json?.message ||
            "Transaction could not be verified as successful.";
        }
      } catch (err) {
        console.error("[/giving/verify] Verification request error:", err);
        errorMessage = "Unable to connect to Paystack verification service.";
      }
    }
  }

  return (
    <div className="w-full min-h-[85vh] bg-[#f8f9fa] pt-[150px] pb-24">
      <Container className="max-w-2xl">
        <div className="bg-white rounded-[28px] border border-gray-200 p-8 sm:p-12 shadow-xl text-center">
          {status === "success" && txDetails ? (
            <>
              <div className="size-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-5">
                <CheckCircle2 className="size-9" />
              </div>

              <span className="inline-block px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold uppercase tracking-wider mb-3">
                Payment Verified
              </span>

              <h1 className="font-display font-recursive-sans font-bold text-2xl sm:text-3xl text-[#0a0a0a] mb-2">
                Thank You for Your Generosity!
              </h1>

              <p className="text-gray-600 text-sm sm:text-base max-w-md mx-auto mb-8 leading-relaxed">
                God bless the fruits of your labour in Jesus&apos; Name. Your seed has been
                received and recorded by RCCG Court of His Majesty.
              </p>

              <div className="bg-gray-50 rounded-2xl border border-gray-200 p-6 text-left space-y-3 text-sm mb-8">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-gray-200">
                  <span className="text-gray-500">Amount Given</span>
                  <span className="font-display font-bold text-xl text-[#0a0a0a]">
                    {txDetails.currency} {txDetails.amount.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500">Category</span>
                  <span className="font-semibold text-[#180c62]">{txDetails.category}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500">Donor</span>
                  <span className="font-medium text-gray-900">{txDetails.donorName}</span>
                </div>
                {txDetails.donorEmail && (
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-gray-500">Email</span>
                    <span className="font-medium text-gray-900">{txDetails.donorEmail}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500">Reference</span>
                  <span className="font-mono text-xs text-gray-700">{txDetails.reference}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500">Date Verified</span>
                  <span className="text-gray-700">
                    {new Date(txDetails.paidAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href="/give"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[#180c62] hover:bg-[#251394] text-white text-sm font-semibold transition-all shadow-sm w-full sm:w-auto"
                >
                  <Heart className="size-4" />
                  <span>Give Again</span>
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full border border-gray-300 hover:bg-gray-50 text-gray-800 text-sm font-semibold transition-all w-full sm:w-auto"
                >
                  <ArrowLeft className="size-4" />
                  <span>Return Home</span>
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="size-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-5">
                <XCircle className="size-9" />
              </div>

              <h1 className="font-display font-recursive-sans font-bold text-2xl sm:text-3xl text-[#0a0a0a] mb-2">
                Verification Unsuccessful
              </h1>

              <p className="text-gray-600 text-sm sm:text-base max-w-md mx-auto mb-6 leading-relaxed">
                {errorMessage}
              </p>

              {reference && (
                <p className="text-xs font-mono text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg inline-block mb-8">
                  Ref: {reference}
                </p>
              )}

              <div>
                <Link
                  href="/give"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[#f0a505] hover:bg-[#d99504] text-[#0a0a0a] text-sm font-semibold transition-all shadow-sm"
                >
                  <ArrowLeft className="size-4" />
                  <span>Return to Online Giving</span>
                </Link>
              </div>
            </>
          )}
        </div>
      </Container>
    </div>
  );
}
