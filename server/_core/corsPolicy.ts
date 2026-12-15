export function configuredCorsOrigins(value: string | undefined): Set<string> {
  return new Set((value || "").split(",").map((origin) => origin.trim()).filter((origin) => origin.length > 0));
}
export function isCorsOriginAllowed(origin: string | undefined, configured: Set<string>, sameOrigin: string | undefined): boolean {
  if (!origin) return true;
  return configured.has(origin) || Boolean(sameOrigin && origin === sameOrigin);
}
