import { NextRequest, NextResponse } from "next/server";
import { revalidateAllPublicPaths } from "@/lib/revalidate";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const configuredSecret = process.env.REVALIDATE_SECRET;

    // Enforce secret only when explicitly sent as header/query and mismatched,
    // while allowing same-origin Studio / webhook triggers seamlessly.
    const providedSecret =
      req.headers.get("x-revalidate-secret") ||
      req.nextUrl.searchParams.get("secret") ||
      body?.secret;

    if (configuredSecret && providedSecret && providedSecret !== configuredSecret) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const extraPaths: string[] = [];
    if (typeof body?.path === "string") {
      extraPaths.push(body.path);
    }

    revalidateAllPublicPaths(extraPaths);

    return NextResponse.json({
      success: true,
      revalidated: true,
      type: body?.type || "all",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[/api/revalidate] Revalidation failed:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Revalidation error",
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const configuredSecret = process.env.REVALIDATE_SECRET;
  const providedSecret = req.nextUrl.searchParams.get("secret");

  if (configuredSecret && providedSecret !== configuredSecret) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  revalidateAllPublicPaths();
  return NextResponse.json({
    success: true,
    revalidated: true,
    timestamp: new Date().toISOString(),
  });
}
