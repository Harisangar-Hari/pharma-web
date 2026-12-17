import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

const rawSecret = process.env.JWT_SECRET;

if (!rawSecret || rawSecret.length < 32) {
  throw new Error(
    "JWT_SECRET is missing or shorter than 32 characters. Add a long random value to .env."
  );
}

const SECRET = new TextEncoder().encode(rawSecret);
const COOKIE_NAME = "auth_token";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export type UserRole =
  | "CUSTOMER"
  | "DISPENSER"
  | "CASHIER"
  | "PHARMACIST"
  | "ADMIN";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
};

export async function createSession(user: SessionUser) {
  const token = await new SignJWT({ ...user })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(SECRET);

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

/**
 * Cached per request: layouts, pages and actions can call this freely
 * without re-reading the cookie or re-verifying the JWT each time.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, SECRET);
    return {
      id: payload.id as string,
      email: payload.email as string,
      name: payload.name as string,
      role: payload.role as SessionUser["role"],
    };
  } catch {
    return null;
  }
});

export const getCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  return prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      role: true,
      loyaltyPoints: true,
      createdAt: true,
    },
  });
});
