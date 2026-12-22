import { Request, Response } from "express";
import { randomUUID } from "crypto";
import {
  createUser,
  getUserByEmail,
  createSession,
  deleteSession,
} from "../config/db";
import {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  normalizeEmail,
  isValidEmail,
} from "../utils/auth";

// POST /api/auth/signup - Register a new user and return a session token
export async function signUp(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password } = req.body ?? {};

    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ error: "Name is required" });
      return;
    }

    if (!email || typeof email !== "string" || !isValidEmail(normalizeEmail(email))) {
      res.status(400).json({ error: "A valid email address is required" });
      return;
    }

    if (!password || typeof password !== "string" || password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters long" });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    const existingUser = await getUserByEmail(normalizedEmail);
    if (existingUser) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await hashPassword(password);
    const user = await createUser({
      id: `user_${randomUUID()}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    const { token, tokenHash, expiresAt } = generateSessionToken();
    await createSession(tokenHash, user.id, expiresAt);

    res.status(201).json({ user, token });
  } catch (error) {
    console.error("Failed to sign up user:", error);
    res.status(500).json({ error: "Failed to create account" });
  }
}

// POST /api/auth/signin - Authenticate an existing user and return a session token
export async function signIn(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body ?? {};

    if (!email || typeof email !== "string" || !password || typeof password !== "string") {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await getUserByEmail(normalizedEmail);
    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const isMatch = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const { token, tokenHash, expiresAt } = generateSessionToken();
    await createSession(tokenHash, user.id, expiresAt);

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
      token,
    });
  } catch (error) {
    console.error("Failed to sign in user:", error);
    res.status(500).json({ error: "Failed to sign in" });
  }
}

// GET /api/auth/me - Return the currently authenticated user
export function getMe(req: Request, res: Response): void {
  res.json({ user: req.user });
}

// POST /api/auth/signout - Invalidate the current session token
export async function signOut(req: Request, res: Response): Promise<void> {
  try {
    if (req.authTokenHash) {
      await deleteSession(req.authTokenHash);
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Failed to sign out:", error);
    res.status(500).json({ error: "Failed to sign out" });
  }
}
