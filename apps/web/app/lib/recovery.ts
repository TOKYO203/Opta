export type AuthHashParams = {
  accessToken: string;
  refreshToken: string;
  type: string;
  error: string;
  errorCode: string;
  errorDescription: string;
};

/**
 * Read Supabase implicit-flow auth parameters from the URL fragment or query.
 * Recovery links normally deliver these in the fragment, which never reaches
 * the server. Nothing in this module logs or renders token values.
 */
export function readAuthHashParams(search: string, hash: string): AuthHashParams {
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  const query = new URLSearchParams(search);
  const read = (key: string) => fragment.get(key) ?? query.get(key) ?? "";
  return {
    accessToken: read("access_token"),
    refreshToken: read("refresh_token"),
    type: read("type"),
    error: read("error"),
    errorCode: read("error_code"),
    errorDescription: read("error_description"),
  };
}

export function hasAuthTokens(params: AuthHashParams): boolean {
  return Boolean(params.accessToken && params.refreshToken);
}

function isAuthLinkType(type: string): boolean {
  return type === "" || type === "recovery" || type === "invite";
}

function isKnownRecoveryError(params: AuthHashParams): boolean {
  if (
    params.errorCode === "otp_expired"
    || params.errorCode === "access_denied"
    || params.errorCode === "email_link_invalid"
    || params.errorCode === "invalid_token"
  ) {
    return true;
  }
  if (params.error === "access_denied") return true;
  return /email link|link is invalid|link has expired/i.test(params.errorDescription);
}

/**
 * Supabase may fall back to the configured Site URL when the requested
 * redirect target is not in its allow list. That puts the recovery fragment
 * on "/" instead of "/definir-mot-de-passe". This helper computes the local
 * recovery route to use for either a token fragment or an explicit Auth error.
 */
export function recoveryRedirectTarget(
  pathname: string,
  search: string,
  hash: string,
): string | null {
  if (pathname === "/definir-mot-de-passe") return null;
  const params = readAuthHashParams(search, hash);
  const tokenFlow = hasAuthTokens(params) && isAuthLinkType(params.type);
  const errorFlow = isKnownRecoveryError(params);
  if (!tokenFlow && !errorFlow) return null;
  return `/definir-mot-de-passe${search}${hash}`;
}

export function recoveryErrorMessage(params: AuthHashParams): string | null {
  if (!params.error && !params.errorCode && !params.errorDescription) return null;
  if (
    params.errorCode === "otp_expired"
    || params.errorCode === "access_denied"
    || params.error === "access_denied"
  ) {
    return "Ce lien de réinitialisation est expiré ou a déjà été utilisé. Demandez un nouveau lien pour définir un nouveau mot de passe.";
  }
  return "Le lien de réinitialisation n'est pas valide. Demandez un nouveau lien pour définir un nouveau mot de passe.";
}
