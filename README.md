# Kipu API Proxy for Kipu Note Hub

This is the secure backend API proxy.

Your React app should call this proxy, not Kipu directly.

## Endpoint

After deployment:

```txt
https://YOURDOMAIN.com/api/kipu/client-chart
```

Paste that into the Kipu Note Hub field called:

```txt
Secure Kipu Proxy URL
```

The app will add:

```txt
?client=MRN_OR_CLIENT_ID
```

## Environment variables

Copy `.env.example` to `.env.local` locally, or add these in Vercel:

```txt
KIPU_API_BASE_URL=
KIPU_API_TOKEN=
KIPU_AUTH_MODE=
KIPU_API_KEY_HEADER=
KIPU_CHART_PATH_TEMPLATE=
ALLOWED_ORIGIN=
```

## Auth modes

Bearer token:

```txt
KIPU_AUTH_MODE=bearer
KIPU_API_TOKEN=your-token
```

API key header:

```txt
KIPU_AUTH_MODE=api-key
KIPU_API_KEY_HEADER=x-api-key
KIPU_API_TOKEN=your-token
```

## Run locally

```bash
npm install
npm run dev
```

Test:

```txt
http://localhost:3000/api/kipu/client-chart?client=TEST_MRN
```

## Important

Kipu API endpoint paths and auth format can vary by tenant/API setup. Get the exact base URL, auth format, and endpoint path from Kipu API Management.
