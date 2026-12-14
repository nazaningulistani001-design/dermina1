import type { CookieOptions, Request } from "express";

export function getSessionCookieOptions(_req: Request): CookieOptions {
  // Preview is public HTTPS in a cross-site frame even when the upstream request is HTTP.
  return { httpOnly: true, path: "/", sameSite: "none", secure: true };
}

export function getPasswordSessionCookieOptions(_req: Request): CookieOptions {
  return { httpOnly: true, path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" || _req.secure };
}
