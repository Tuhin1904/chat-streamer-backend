import { Request, Response, NextFunction } from "express";
import { getUserBySessionTokenHash, chatBelongsToUser } from "../config/db";
import { hashSessionToken } from "../utils/auth";

/**
 * Authenticates requests using `Authorization: Bearer <token>`.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const tokenHash = hashSessionToken(token);
    const user = await getUserBySessionTokenHash(tokenHash);
    if (!user) {
      res.status(401).json({ error: "Invalid or expired token" });
      return;
    }

    req.user = user;
    req.authTokenHash = tokenHash;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * For endpoints that optionally accept `chatId` in the body (e.g. POST /api/chat),
 * ensures the chat exists and belongs to the authenticated user.
 */
export async function verifyOptionalChatOwnership(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { chatId } = req.body ?? {};
    if (!chatId) {
      next();
      return;
    }

    const owned = await chatBelongsToUser(String(chatId), req.user!.id);
    if (!owned) {
      res.status(404).json({ error: "Chat not found" });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
}
