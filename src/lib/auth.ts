/**
 * Auth utilities for server-side session verification.
 *
 * Every API route and Server Action must call requireAuth() first.
 * Never trust client-sent user IDs or roles.
 */

import { createClient } from "./supabase/server";
import prisma from "./prisma";
import { Role } from "../../generated/prisma";
import { redirect } from "next/navigation";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  fullName: string | null;
}

/**
 * Get the currently authenticated user from Supabase session.
 * Returns null if not authenticated.
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  // Look up the user in our local DB (mirrors Supabase auth.users)
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, email: true, role: true, fullName: true },
  });

  if (!dbUser) {
    // Check if a row already exists with this email (e.g. stale seed data
    // or a previous auth ID). If so, update its id to match Supabase.
    const byEmail = await prisma.user.findUnique({
      where: { email: user.email! },
      select: { id: true, email: true, role: true, fullName: true },
    });

    if (byEmail) {
      // Reconcile: update the stored id to match the current Supabase user id.
      const reconciled = await prisma.user.update({
        where: { email: user.email! },
        data: { id: user.id },
        select: { id: true, email: true, role: true, fullName: true },
      });
      return reconciled;
    }

    // Truly new user — create the row. Upsert on id handles concurrent requests.
    const newUser = await prisma.user.upsert({
      where: { id: user.id },
      create: {
        id: user.id,
        email: user.email!,
        fullName: user.user_metadata?.full_name ?? null,
        role: Role.STAFF,
      },
      update: {},
      select: { id: true, email: true, role: true, fullName: true },
    });
    return newUser;
  }

  return dbUser;
}

/**
 * Require authentication. Redirects to /login if not authenticated.
 * Use in Server Components and Server Actions.
 */
export async function requireAuth(locale = "en"): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) {
    redirect(`/${locale}/login`);
  }
  return user;
}

/**
 * Require OWNER role. Throws 403 if the user is not an owner.
 * Use in API routes that are owner-only.
 */
export async function requireOwner(): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  if (user.role !== Role.OWNER) {
    throw new Error("Forbidden: Owner role required");
  }
  return user;
}

/**
 * Check if the current user can edit historical sales (OWNER only).
 */
export function canEditHistoricalSales(user: AuthUser): boolean {
  return user.role === Role.OWNER;
}

/**
 * Check if the current user can void sales (OWNER only).
 */
export function canVoidSales(user: AuthUser): boolean {
  return user.role === Role.OWNER;
}
