import { cloudflareContext } from "../lib/cloudflare-context";
import { publicProductImageResponse } from "../lib/product-media.server";
import type { Route } from "./+types/media-public";

export async function loader({ context, params }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return publicProductImageResponse(env, params.imageId);
}
