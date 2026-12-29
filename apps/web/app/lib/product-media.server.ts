import type { AdminContext } from "./admin.server.ts";
import { adminSelect } from "./admin.server.ts";
import { resolveAuthUser } from "./auth.ts";
import { getSupabaseConfig } from "./supabase.ts";
import {
  isExternalProductImageSource,
  isProductMediaStoragePath,
  isSubmissionImageStoragePath,
  PRODUCT_IMAGE_BUCKET,
} from "./product-images.ts";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function imageNotFound(): Response {
  return new Response("Image introuvable.", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function fetchStorageObject(
  config: { url: string; anonKey: string },
  accessToken: string,
  storagePath: string,
  cacheControl: string,
): Promise<Response> {
  if (!isProductMediaStoragePath(storagePath)) return imageNotFound();

  const upstream = await fetch(
    `${config.url}/storage/v1/object/${PRODUCT_IMAGE_BUCKET}/${storagePath}`,
    {
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );
  if (!upstream.ok) return imageNotFound();

  const contentType = upstream.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("image/")) return imageNotFound();

  const headers = new Headers();
  headers.set("Content-Type", contentType);
  headers.set("Content-Disposition", "inline");
  headers.set("Cache-Control", cacheControl);
  headers.set("X-Content-Type-Options", "nosniff");

  return new Response(upstream.body, { status: 200, headers });
}

async function responseForSource(
  config: { url: string; anonKey: string },
  accessToken: string,
  source: string,
  cacheControl: string,
): Promise<Response> {
  if (isExternalProductImageSource(source)) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: source,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  return fetchStorageObject(config, accessToken, source, cacheControl);
}

export async function publicProductImageResponse(
  env: unknown,
  imageId: string | undefined,
): Promise<Response> {
  if (!imageId || !UUID_PATTERN.test(imageId)) return imageNotFound();
  const config = getSupabaseConfig(env);
  if (!config) return imageNotFound();

  try {
    const response = await fetch(
      `${config.url}/rest/v1/product_images?select=url&id=eq.${encodeURIComponent(imageId)}&limit=1`,
      {
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
          Accept: "application/json",
        },
      },
    );
    if (!response.ok) return imageNotFound();
    const payload: unknown = await response.json();
    if (!Array.isArray(payload) || typeof payload[0]?.url !== "string") {
      return imageNotFound();
    }
    return responseForSource(
      config,
      config.anonKey,
      payload[0].url,
      "public, max-age=86400, immutable",
    );
  } catch (error) {
    console.error("Public product image load failed", error);
    return imageNotFound();
  }
}

export async function adminProductImageResponse(
  ctx: AdminContext,
  imageId: string | undefined,
): Promise<Response> {
  if (!imageId || !UUID_PATTERN.test(imageId)) return imageNotFound();

  try {
    const rows = await adminSelect<{ url: string }>(ctx, "product_images", {
      select: "url",
      id: `eq.${imageId}`,
      limit: "1",
    });
    if (typeof rows[0]?.url !== "string") return imageNotFound();
    return responseForSource(
      ctx.config,
      ctx.accessToken,
      rows[0].url,
      "private, max-age=300",
    );
  } catch (error) {
    console.error("Admin product image load failed", error);
    return imageNotFound();
  }
}

export async function submissionImageResponse(
  env: unknown,
  request: Request,
  imageId: string | undefined,
): Promise<Response> {
  if (!imageId || !UUID_PATTERN.test(imageId)) return imageNotFound();
  const config = getSupabaseConfig(env);
  if (!config) return imageNotFound();

  const auth = await resolveAuthUser(env, request);
  if (!auth.user || !auth.accessToken) return imageNotFound();

  try {
    const response = await fetch(
      `${config.url}/rest/v1/product_submission_images?select=url&id=eq.${encodeURIComponent(imageId)}&limit=1`,
      {
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${auth.accessToken}`,
          Accept: "application/json",
        },
      },
    );
    if (!response.ok) return imageNotFound();
    const payload: unknown = await response.json();
    if (!Array.isArray(payload) || typeof payload[0]?.url !== "string") {
      return imageNotFound();
    }
    const storagePath = payload[0].url;
    if (!isSubmissionImageStoragePath(storagePath)) return imageNotFound();

    const upstream = await fetch(
      `${config.url}/storage/v1/object/${PRODUCT_IMAGE_BUCKET}/${storagePath}`,
      {
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${auth.accessToken}`,
        },
      },
    );
    if (!upstream.ok) return imageNotFound();
    const contentType = upstream.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("image/")) return imageNotFound();

    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set("Content-Disposition", "inline");
    headers.set("Cache-Control", "private, max-age=300");
    headers.set("X-Content-Type-Options", "nosniff");
    for (const cookie of auth.setCookieHeaders) headers.append("Set-Cookie", cookie);
    return new Response(upstream.body, { status: 200, headers });
  } catch (error) {
    console.error("Submission image load failed", error);
    return imageNotFound();
  }
}
