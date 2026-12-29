import { cloudflareContext } from "../lib/cloudflare-context";
import { requireAdmin } from "../lib/admin.server";
import { adminProductImageResponse } from "../lib/product-media.server";
import type { Route } from "./+types/media-admin";

export async function loader({ context, params, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const auth = await requireAdmin(env, request);
  if (auth instanceof Response) return auth;
  return adminProductImageResponse(auth, params.imageId);
}
