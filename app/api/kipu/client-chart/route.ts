export async function GET(req: Request) {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };

  try {
    const { searchParams } = new URL(req.url);

    const client = searchParams.get("client");

    if (!client) {
      return Response.json(
        { error: "Missing client" },
        {
          status: 400,
          headers: corsHeaders,
        }
      );
    }

    const KIPU_API_BASE_URL = process.env.KIPU_API_BASE_URL;
    const KIPU_ACCESS_ID = process.env.KIPU_ACCESS_ID;
    const KIPU_SECRET_KEY = process.env.KIPU_SECRET_KEY;

    if (!KIPU_API_BASE_URL) {
      return Response.json(
        { error: "Missing KIPU_API_BASE_URL" },
        {
          status: 500,
          headers: corsHeaders,
        }
      );
    }

    if (!KIPU_ACCESS_ID) {
      return Response.json(
        { error: "Missing KIPU_ACCESS_ID" },
        {
          status: 500,
          headers: corsHeaders,
        }
      );
    }

    if (!KIPU_SECRET_KEY) {
      return Response.json(
        { error: "Missing KIPU_SECRET_KEY" },
        {
          status: 500,
          headers: corsHeaders,
        }
      );
    }

    const censusUrl =
      `${KIPU_API_BASE_URL}/api/episodes/census` +
      `?phi_level=high` +
      `&per=100` +
      `&include_last_dosage_details=true` +
      `&app_id=${KIPU_ACCESS_ID}`;

    const censusRes = await fetch(censusUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${KIPU_SECRET_KEY}`,
        Accept: "application/json",
      },
    });

    const censusText = await censusRes.text();

    let censusData: any = {};

    try {
      censusData = censusText ? JSON.parse(censusText) : {};
    } catch {
      censusData = { raw: censusText };
    }

    if (!censusRes.ok) {
      return Response.json(
        {
          error: "Kipu census request failed",
          status: censusRes.status,
          detail: censusData,
        },
        {
          status: 500,
          headers: corsHeaders,
        }
      );
    }

    const episodes = censusData.episodes || [];

    const search = String(client).trim().toLowerCase();

    const matched = episodes.find((e: any) => {
      return (
        String(e.casefile_id || "")
          .toLowerCase()
          .includes(search) ||

        String(e.mr_number || "")
          .toLowerCase() === search ||

        String(e.first_name || "")
          .toLowerCase()
          .includes(search) ||

        String(e.last_name || "")
          .toLowerCase()
          .includes(search)
      );
    });

    if (!matched) {
      return Response.json(
        {
          source: "kipu",
          client,
          fetchedAt: new Date().toISOString(),
          status: "not_found",
          message:
            "Connected to Kipu, but no matching episode was found for this MRN / Chart ID.",
          censusRequestUri: censusUrl,
          chart: {
            census: censusData,
          },
        },
        {
          status: 200,
          headers: corsHeaders,
        }
      );
    }

    const episodeId =
      String(matched.casefile_id || "")
        .split(":")[0]
        .trim();

    const episodeUrl =
      `${KIPU_API_BASE_URL}/api/episodes/${episodeId}` +
      `?phi_level=high` +
      `&include_last_dosage_details=true` +
      `&app_id=${KIPU_ACCESS_ID}`;

    const episodeRes = await fetch(episodeUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${KIPU_SECRET_KEY}`,
        Accept: "application/json",
      },
    });

    const episodeText = await episodeRes.text();

    let episodeData: any = {};

    try {
      episodeData = episodeText ? JSON.parse(episodeText) : {};
    } catch {
      episodeData = { raw: episodeText };
    }

    if (!episodeRes.ok) {
      return Response.json(
        {
          error: "Kipu episode request failed",
          status: episodeRes.status,
          episodeRequestUri: episodeUrl,
          matched,
          detail: episodeData,
        },
        {
          status: 404,
          headers: corsHeaders,
        }
      );
    }

    return Response.json(
      {
        source: "kipu",
        client,
        fetchedAt: new Date().toISOString(),
        matched,
        chart: episodeData,
      },
      {
        status: 200,
        headers: corsHeaders,
      }
    );
  } catch (err: any) {
    return Response.json(
      {
        error: "Proxy failed",
        detail: err?.message || "unknown error",
      },
      {
        status: 500,
        headers: {
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}
