import { NextRequest, NextResponse } from "next/server";

function jsonResponse(body: unknown, status = 200, origin?: string | null) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });

  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }

  return new NextResponse(JSON.stringify(body), { status, headers });
}

function getAllowedOrigin(request: NextRequest) {
  const configured = process.env.ALLOWED_ORIGIN || "";
  const origin = request.headers.get("origin");

  if (!origin || !configured) return null;
  if (configured === "*") return origin;

  const allowed = configured
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return allowed.includes(origin) ? origin : null;
}

function buildKipuHeaders() {
  const token = process.env.KIPU_API_TOKEN;
  const authMode = (process.env.KIPU_AUTH_MODE || "bearer").toLowerCase();
  const apiKeyHeader = process.env.KIPU_API_KEY_HEADER || "x-api-key";

  if (!token) {
    throw new Error("Missing KIPU_API_TOKEN environment variable.");
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (authMode === "api-key") {
    headers[apiKeyHeader] = token;
  } else {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function buildKipuUrl(client: string) {
  const baseUrl = process.env.KIPU_API_BASE_URL;
  const pathTemplate = process.env.KIPU_CHART_PATH_TEMPLATE || "/api/patients/{client}";

  if (!baseUrl) {
    throw new Error("Missing KIPU_API_BASE_URL environment variable.");
  }

  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const path = pathTemplate
    .replace("{client}", encodeURIComponent(client))
    .replace(/^\/?/, "/");

  return `${normalizedBase}${path}`;
}

export async function OPTIONS(request: NextRequest) {
  const origin = getAllowedOrigin(request);
  const headers = new Headers();

  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }

  headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  headers.set("Access-Control-Max-Age", "86400");

  return new NextResponse(null, { status: 204, headers });
}

export async function GET(request: NextRequest) {
  const origin = getAllowedOrigin(request);

  try {
    const { searchParams } = new URL(request.url);
    const client = searchParams.get("client");

    if (!client) {
      return jsonResponse({ error: "Missing client query parameter." }, 400, origin);
    }

    const kipuUrl = buildKipuUrl(client);
    const response = await fetch(kipuUrl, {
      method: "GET",
      headers: buildKipuHeaders(),
      cache: "no-store",
    });

    const contentType = response.headers.get("content-type") || "";
    const rawText = await response.text();

    let body: unknown = rawText;
    if (contentType.includes("application/json")) {
      try {
        body = JSON.parse(rawText);
      } catch {
        body = { raw: rawText };
      }
    }

    if (!response.ok) {
      return jsonResponse({
        error: "Kipu API request failed.",
        detail: typeof body === "string" ? body : JSON.stringify(body),
      }, response.status, origin);
    }

    return jsonResponse({
      source: "kipu",
      client,
      fetchedAt: new Date().toISOString(),
      chart: body,
    }, 200, origin);
  } catch (error) {
    return jsonResponse({
      error: "Proxy failed.",
      detail: error instanceof Error ? error.message : "Unknown error",
    }, 500, origin);
  }
}
