import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { note } = await req.json();

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-3-sonnet-20240229",
        max_tokens: 1000,
        messages: [
          {
            role: "user",
            content: `Rewrite this clinical note to be clear, compliant, and medically necessary. Do not add new facts:\n\n${note}`
          }
        ]
      })
    });

    const data = await response.json();

    return NextResponse.json({
      note: data.content?.[0]?.text || ""
    });

  } catch (err) {
    return NextResponse.json(
      { error: "Claude rewrite failed" },
      { status: 500 }
    );
  }
}
