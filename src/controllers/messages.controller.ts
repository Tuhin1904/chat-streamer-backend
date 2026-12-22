import { Request, Response } from "express";
import { randomUUID } from "crypto";
import { chatBelongsToUser, getMessagesByChatId, insertMessage } from "../config/db";

// GET /api/messages?chatId=... - Fetch messages for a specific chat
export async function listMessages(req: Request, res: Response): Promise<void> {
  try {
    const chatId = typeof req.query.chatId === "string" ? req.query.chatId : undefined;

    if (!chatId) {
      res.status(400).json({ error: "chatId query parameter is required" });
      return;
    }

    const owned = await chatBelongsToUser(chatId, req.user!.id);
    if (!owned) {
      res.status(404).json({ error: "Chat not found" });
      return;
    }

    const messages = await getMessagesByChatId(chatId);
    res.json({ messages });
  } catch (error) {
    console.error("Failed to fetch messages:", error);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
}

// POST /api/messages - Store a new message directly in DB
export async function createMessage(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body ?? {};
    const { chatId, sender, text, isFiltered = false } = body;

    if (!chatId || !sender || !text) {
      res.status(400).json({ error: "chatId, sender, and text are required" });
      return;
    }

    const owned = await chatBelongsToUser(String(chatId), req.user!.id);
    if (!owned) {
      res.status(404).json({ error: "Chat not found" });
      return;
    }

    const id = body.id || `msg_${randomUUID()}`;
    const savedMessage = await insertMessage({
      id,
      chatId,
      sender,
      text,
      isFiltered,
    });

    res.status(201).json({ message: savedMessage });
  } catch (error) {
    console.error("Failed to save message:", error);
    res.status(500).json({ error: "Failed to save message" });
  }
}
