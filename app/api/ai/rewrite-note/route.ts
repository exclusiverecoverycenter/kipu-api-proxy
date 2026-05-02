import { NextRequest, NextResponse } from "next/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function POST(req: NextRequest) {
  try {
    const { note, form, score } = await req.json();

    if (!process.env.ANTHROPIC_API_KEY) {
      return NextResponse.json(
        { error: "Missing ANTHROPIC_API_KEY" },
        { status: 500, headers: corsHeaders }
      );
    }

    if (!note) {
      return NextResponse.json(
        { error: "Missing note text" },
        { status: 400, headers: corsHeaders }
      );
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-latest",
        max_tokens: 1800,
        messages: [
          {
            role: "user",
            content:
              "Rewrite this clinical note to be professional, clear, medically necessary, payer-review friendly, and audit-ready. Do not invent facts. Do not add symptoms, services, risk statements, diagnoses, or interventions that are not supported. Keep the same clinical meaning.\n\nScore info:\n" +
              JSON.stringify(score || {}) +
              "\n\nForm data:\n" +
              JSON.stringify(form || {}) +
              "\n\nNote:\n" +
              note,
          },
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: "Claude API failed", detail: data },
        { status: response.status, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { note: data.content?.[0]?.text || "" },
      { headers: corsHeaders }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "AI rewrite failed",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
