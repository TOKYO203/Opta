import { cloudflareContext } from "../lib/cloudflare-context";
import { submissionImageResponse } from "../lib/product-media.server";
import type { Route } from "./+types/media-submission";

export async function loader({ context, params, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  return submissionImageResponse(env, request, params.imageId);
}
