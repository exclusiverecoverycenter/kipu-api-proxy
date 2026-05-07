import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: corsHeaders });
}

function buildQuery(params: Record<string, string>) {
  return Object.entries(params)
    .filter(([, value]) => value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
}

function signKipuGet(requestUri: string, date: string) {
  const accessId = process.env.KIPU_ACCESS_ID;
  const secretKey = process.env.KIPU_SECRET_KEY;

  if (!accessId) throw new Error("Missing KIPU_ACCESS_ID");
  if (!secretKey) throw new Error("Missing KIPU_SECRET_KEY");

  const canonical = `,,${requestUri},${date}`;

  const signature = crypto
    .createHmac("sha256", secretKey)
    .update(canonical)
    .digest("base64");

  return `APIAuth-HMAC-SHA256 ${accessId}:${signature}`;
}

async function kipuGet(path: string, params: Record<string, string>) {
  const baseUrl = (process.env.KIPU_API_BASE_URL || "https://api.kipuapi.com").replace(/\/+$/, "");
  const appId = process.env.KIPU_APP_ID;

  if (!appId) throw new Error("Missing KIPU_APP_ID");

  const query = buildQuery({ ...params, app_id: appId });
  const requestUri = `/api${path}${query ? `?${query}` : ""}`;
  const date = new Date().toUTCString();

  const response = await fetch(`${baseUrl}${requestUri}`, {
    method: "GET",
    headers: {
      Accept: "application/vnd.kipusystems+json; version=4",
      Date: date,
      Authorization: signKipuGet(requestUri, date),
    },
    cache: "no-store",
  });

  const text = await response.text();

  let body: any = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }

  return {
    ok: response.ok,
    status: response.status,
    requestUri,
    body,
    raw: text,
  };
}

function normalize(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function getEpisodesArray(censusBody: any) {
  if (Array.isArray(censusBody)) return censusBody;
  if (Array.isArray(censusBody?.episodes)) return censusBody.episodes;
  if (Array.isArray(censusBody?.patients)) return censusBody.patients;
  if (Array.isArray(censusBody?.data)) return censusBody.data;
  return [];
}

function findMatchingEpisode(censusBody: any, client: string) {
  const search = normalize(client);
  const episodes = getEpisodesArray(censusBody);

  return episodes.find((episode: any) => {
    const fullName = normalize(`${episode?.first_name || ""} ${episode?.last_name || ""}`);

    return (
      normalize(episode?.mr_number) === search ||
      normalize(episode?.casefile_id).includes(search) ||
      normalize(episode?.first_name).includes(search) ||
      normalize(episode?.last_name).includes(search) ||
      fullName.includes(search)
    );
  });
}

function getActiveTreatmentEpisodeUuid(episode: any) {
  if (!Array.isArray(episode?.treatment_episodes)) return "";

  const active = episode.treatment_episodes.find((item: any) => !item.end_time);
  if (active?.id) return active.id;

  if (episode.treatment_episodes[0]?.id) {
    return episode.treatment_episodes[0].id;
  }

  return "";
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const client = searchParams.get("client");

    if (!client) {
      return json({ error: "Missing client" }, 400);
    }

    const census = await kipuGet("/episodes/census", {
      phi_level: "high",
      per: "100",
      include_last_dosage_details: "true",
    });

    if (!census.ok) {
      return json(
        {
          error: "Kipu census request failed",
          status: census.status,
          requestUri: census.requestUri,
          detail: census.body,
        },
        census.status
      );
    }

    const matched = findMatchingEpisode(census.body, client);

    if (!matched) {
      return json({
        source: "kipu",
        client,
        fetchedAt: new Date().toISOString(),
        status: "not_found",
        message: "Connected to Kipu, but no matching episode was found for this MRN / Chart ID.",
        censusRequestUri: census.requestUri,
        chart: {
          census: census.body,
        },
      });
    }

    const episodeUuid = getActiveTreatmentEpisodeUuid(matched);

    if (!episodeUuid) {
      return json({
        source: "kipu",
        client,
        fetchedAt: new Date().toISOString(),
        status: "no_treatment_episode_uuid",
        message: "Matched the client but could not find an active treatment episode UUID.",
        matched,
      });
    }

    const episode = await kipuGet(`/episodes/${episodeUuid}`, {
      phi_level: "high",
      include_last_dosage_details: "true",
    });

    if (!episode.ok) {
      return json(
        {
          error: "Kipu episode request failed",
          status: episode.status,
          episodeRequestUri: episode.requestUri,
          matched,
          attemptedEpisodeUuid: episodeUuid,
          detail: episode.body,
        },
        episode.status
      );
    }

    return json({
      source: "kipu",
      client,
      fetchedAt: new Date().toISOString(),
      matchedEpisodeUuid: episodeUuid,
      matched,
      chart: episode.body,
      debug: {
        censusRequestUri: census.requestUri,
        episodeRequestUri: episode.requestUri,
      },
    });
  } catch (error) {
    return json(
      {
        error: "Proxy failed",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      500
    );
  }
}
