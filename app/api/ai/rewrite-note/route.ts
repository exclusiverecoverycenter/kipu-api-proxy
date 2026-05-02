import { NextRequest, NextResponse } from "next/server";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const { note } = await req.json();

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input:
          "Rewrite this clinical note to be insurance-friendly, medically necessary, and audit-safe. Do not add new facts.\n\n" +
          note,
      }),
    });

    const data = await response.json();

    return NextResponse.json(
      { note: data.output_text || "" },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (err) {
    return NextResponse.json(
      { error: "AI rewrite failed" },
      { status: 500 }
    );
  }
}
