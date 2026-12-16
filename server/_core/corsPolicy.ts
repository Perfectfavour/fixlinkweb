export function configuredCorsOrigins(value: string | undefined): Set<string> {
  return new Set((value || "").split(",").map((origin) => origin.trim()).filter((origin) => origin.length > 0));
}

export function sameOriginFromProxy(protocol: string | undefined, requestHost: string | undefined, forwardedHost?: string | undefined): string | undefined {
  const host = forwardedHost?.split(",")[0]?.trim() || requestHost?.split(",")[0]?.trim();
  if (!protocol || !host) return undefined;
  return `${protocol.replace(/:$/, "")}://${host}`;
}

export function isCorsOriginAllowed(origin: string | undefined, configured: Set<string>, sameOrigin: string | undefined): boolean {
  if (!origin) return true;
  return configured.has(origin) || Boolean(sameOrigin && origin === sameOrigin);
}
