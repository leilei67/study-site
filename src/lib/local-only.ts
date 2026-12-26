const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * There is no login, so only pages opened on this computer may talk to the site. The Host check stops other sites that
 * point their own domain at 127.0.0.1; the Origin check stops other sites from sending forms here.
 */
export function isLocalRequest(method: string, host: string | null, origin: string | null): boolean {
  if (!host || !LOCAL_HOST.test(host)) return false;
  if (method === "GET" || method === "HEAD") return true;
  return origin === `http://${host}`;
}
