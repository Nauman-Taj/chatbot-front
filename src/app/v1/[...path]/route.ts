import type { NextRequest } from "next/server";

export const maxDuration = 60;

const backendOrigin = (
  process.env.SCOOBY_BACKEND_ORIGIN ?? "https://chatbot-back-iota.vercel.app"
).replace(/\/+$/, "");

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  "accept-encoding",
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

const OMITTED_RESPONSE_HEADERS = new Set([
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "transfer-encoding",
]);

function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path } = await context.params;
  const target = new URL(`${backendOrigin}/v1/${path.map(encodeURIComponent).join("/")}`);
  target.search = request.nextUrl.search;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.arrayBuffer() : undefined;

  const controller = new AbortController();
  const abortUpstream = () => controller.abort();
  if (request.signal.aborted) {
    controller.abort();
  } else {
    request.signal.addEventListener("abort", abortUpstream, { once: true });
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      cache: "no-store",
      redirect: "manual",
      signal: controller.signal,
    });
  } catch {
    request.signal.removeEventListener("abort", abortUpstream);
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    return errorResponse(502, "network_error", "Could not reach the Scooby server.");
  }

  if (!upstream.body) {
    request.signal.removeEventListener("abort", abortUpstream);
    const responseHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      if (!OMITTED_RESPONSE_HEADERS.has(key.toLowerCase())) {
        responseHeaders.append(key, value);
      }
    });
    return new Response(null, { status: upstream.status, headers: responseHeaders });
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!OMITTED_RESPONSE_HEADERS.has(lower) && lower !== "set-cookie") {
      responseHeaders.append(key, value);
    }
  });
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", cookie);
  }

  const reader = upstream.body.getReader();
  const cleanup = () => request.signal.removeEventListener("abort", abortUpstream);

  const stream = new ReadableStream<Uint8Array>({
    async pull(streamController) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          cleanup();
          streamController.close();
          return;
        }
        streamController.enqueue(value);
      } catch (error) {
        cleanup();
        streamController.error(error);
      }
    },
    cancel(reason) {
      controller.abort();
      cleanup();
      return reader.cancel(reason).catch(() => undefined);
    },
  });

  return new Response(stream, { status: upstream.status, headers: responseHeaders });
}

export {
  proxy as DELETE,
  proxy as GET,
  proxy as HEAD,
  proxy as OPTIONS,
  proxy as PATCH,
  proxy as POST,
  proxy as PUT,
};
