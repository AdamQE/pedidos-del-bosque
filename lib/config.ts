export const WHATSAPP_NUMBER = process.env.WHATSAPP_NUMBER ?? "59165345962";
export const SESSION_COOKIE = "del-bosque-admin";

export function getSessionSecret() {
  return process.env.ADMIN_SESSION_SECRET ?? "dev-secret-change-me";
}
