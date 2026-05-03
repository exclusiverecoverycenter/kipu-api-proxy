import { NextResponse } from "next/server";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const client = searchParams.get("client");

    if (!client) {
      return NextResponse.json({ error: "Missing client" }, { status: 400 });
    }

    const base = process.env.KIPU_API_BASE_URL!;
    const path = process.env.KIPU_CHART_PATH_TEMPLATE!.replace("{client}", client);

    const url = `${base}${path}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",

        // ✅ YOUR REAL AUTH
        "X-Access-Id": process.env.KIPU_ACCESS_ID!,
        "X-Security-Key": process.env.KIPU_SECURITY_KEY!,
      },
    });

    const text = await response.text();

    return new NextResponse(text, {
      status: response.status,
      headers: { "Content-Type": "application/json" },
    });

  } catch (err: any) {
    return NextResponse.json(
      { error: "Proxy failed", detail: err.message },
      { status: 500 }
    );
  }
}
