import { NextRequest } from "next/server";

const BACKEND_INTERNAL_ORIGIN = process.env.BACKEND_INTERNAL_ORIGIN ?? "http://127.0.0.1:8000";

function buildBackendUrl(pathSegments: string[], request: NextRequest) {
  const upstream = new URL(`${BACKEND_INTERNAL_ORIGIN.replace(/\/$/, "")}/${pathSegments.join("/")}`);
  upstream.search = request.nextUrl.search;
  return upstream;
}

function buildForwardHeaders(request: NextRequest) {
  const headers = new Headers();
  const passthroughHeaders = ["accept", "content-type", "cookie"];

  for (const header of passthroughHeaders) {
    const value = request.headers.get(header);
    if (value) {
      headers.set(header, value);
    }
  }

  return headers;
}

function resolveTimeoutMs(request: NextRequest) {
  const accept = request.headers.get("accept") ?? "";
  const contentType = request.headers.get("content-type") ?? "";

  if (accept.includes("text/event-stream")) {
    return null;
  }
  if (contentType.includes("multipart/form-data")) {
    return 65000;
  }
  return 15000;
}

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const targetUrl = buildBackendUrl(path, request);
  const timeoutMs = resolveTimeoutMs(request);
  const signal = timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined;
  const method = request.method.toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();

  try {
    const upstreamResponse = await fetch(targetUrl, {
      method,
      headers: buildForwardHeaders(request),
      body,
      redirect: "manual",
      signal,
    });

    const responseHeaders = new Headers(upstreamResponse.headers);
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError" || /aborted|timeout/i.test(error.message));

    return Response.json(
      {
        detail: isTimeout
          ? "后端服务响应超时，请确认后端仍在运行并检查当前请求是否阻塞。"
          : "后端服务不可达，请确认后端地址配置和服务状态。",
      },
      { status: isTimeout ? 504 : 503 },
    );
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, context);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, context);
}

export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, context);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, context);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, context);
}

export async function OPTIONS(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxy(request, context);
}
