import { Request, Response } from "express";
import { randomUUID } from "crypto";
import {
  getAllChats,
  createChat,
  getChatById,
  deleteChat,
  updateChatTitle,
  insertMessage,
} from "../config/db";

// GET /api/chats - Fetch all chat sessions for the signed-in user
export async function listChats(req: Request, res: Response): Promise<void> {
  try {
    const chats = await getAllChats(req.user!.id);
    res.json({ chats });
  } catch (error) {
    console.error("Failed to fetch chats:", error);
    res.status(500).json({ error: "Failed to fetch chats" });
  }
}

// POST /api/chats - Create a new chat session associated with the signed-in user
export async function createNewChat(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body ?? {};
    const title = body.title || "New Chat";
    const id = body.id || `chat_${randomUUID()}`;

    const newChat = await createChat(id, req.user!.id, title);

    const welcomeMsg = await insertMessage({
      id: `welcome_${randomUUID()}`,
      chatId: id,
      sender: "bot",
      text: "Welcome to Chat Streamer! 👋 Ask me anything, or test keyword filters in real time.",
      isFiltered: false,
    });

    res.status(201).json({
      chat: newChat,
      initialMessage: welcomeMsg,
    });
  } catch (error) {
    console.error("Failed to create chat:", error);
    res.status(500).json({ error: "Failed to create chat" });
  }
}

// GET /api/chats/:id - Fetch single chat with its messages
export async function getChat(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const result = await getChatById(id, req.user!.id);

    if (!result) {
      res.status(404).json({ error: "Chat not found" });
      return;
    }

    res.json(result);
  } catch (error) {
    console.error("Failed to get chat:", error);
    res.status(500).json({ error: "Failed to get chat" });
  }
}

// DELETE /api/chats/:id - Delete a chat session
export async function removeChat(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const deleted = await deleteChat(id, req.user!.id);

    if (!deleted) {
      res.status(404).json({ error: "Chat not found" });
      return;
    }

    res.json({ success: true, id });
  } catch (error) {
    console.error("Failed to delete chat:", error);
    res.status(500).json({ error: "Failed to delete chat" });
  }
}

// PATCH /api/chats/:id - Update chat title
export async function renameChat(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { title } = req.body ?? {};

    if (!title) {
      res.status(400).json({ error: "Title is required" });
      return;
    }

    const updated = await updateChatTitle(id, req.user!.id, title);
    if (!updated) {
      res.status(404).json({ error: "Chat not found" });
      return;
    }

    res.json({ success: true, id, title });
  } catch (error) {
    console.error("Failed to update chat:", error);
    res.status(500).json({ error: "Failed to update chat" });
  }
}
