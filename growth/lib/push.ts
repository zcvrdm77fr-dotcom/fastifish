export const periods = {
  weekends: "Lauantai ja sunnuntai",
  saturday: "Lauantai",
  sunday: "Sunnuntai",
};
export function validSubscription(sub: unknown) {
  if (
    !sub ||
    typeof sub !== "object" ||
    !("endpoint" in sub) ||
    typeof sub.endpoint !== "string" ||
    sub.endpoint.length > 2048 ||
    !("keys" in sub)
  )
    return false;
  try {
    const url = new URL(sub.endpoint);
    const keys = sub.keys as { auth: string; p256dh: string };
    const allowed = [
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
      "push.services.mozilla.com",
      "web.push.apple.com",
      "notify.windows.com",
    ];
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.hash &&
      url.pathname.length > 1 &&
      allowed.some(
        (host) => url.hostname === host || url.hostname.endsWith("." + host),
      ) &&
      /^[A-Za-z0-9_-]{22}$/.test(keys.auth) &&
      /^[A-Za-z0-9_-]{87}$/.test(keys.p256dh)
    );
  } catch {
    return false;
  }
}
