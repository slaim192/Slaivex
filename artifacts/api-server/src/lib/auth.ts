import { type Request, type Response, type NextFunction } from "express";
import crypto from "crypto";

// Simple token store: Map<token, userId>
const tokenStore = new Map<string, number>();

export function generateToken(userId: number): string {
  const token = crypto.randomBytes(32).toString("hex");
  tokenStore.set(token, userId);
  return token;
}

export function getUserIdFromToken(token: string): number | null {
  return tokenStore.get(token) ?? null;
}

export function revokeToken(token: string): void {
  tokenStore.delete(token);
}

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "slaivex_salt_2026").digest("hex");
}

export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

export interface AuthRequest extends Request {
  userId?: number;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const token = authHeader.slice(7);
  const userId = getUserIdFromToken(token);
  if (!userId) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }
  req.userId = userId;
  next();
}
