import { Request, Response } from "express";
import { randomUUID } from "crypto";
import { GoogleGenAI } from "@google/genai";
import { insertMessage, getMessagesByChatId } from "../config/db";

// POST /api/chat - Save user message, call Gemini with context, and save reply
export async function sendChatMessage(req: Request, res: Response): Promise<void> {
  try {
    const { message, chatId } = req.body ?? {};

    // Save user message to database if chatId is provided
    if (chatId) {
      await insertMessage({
        id: `user_${randomUUID()}`,
        chatId,
        sender: "user",
        text: message,
      });
    }

    // 1. Google Gemini API Key Validation
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      const noticeReply =
        "⚠️ Google Gemini API key not configured yet.\n\n" +
        "To chat with Gemini live:\n" +
        "1. Get a free API key at https://aistudio.google.com/app/apikey\n" +
        "2. Add it to `chat-streamer-backend/.env`:\n" +
        "   GEMINI_API_KEY=your_key_here\n" +
        "3. Restart the backend server (`npm run dev`).";

      if (chatId) {
        await insertMessage({
          id: `bot_${randomUUID()}`,
          chatId,
          sender: "bot",
          text: noticeReply,
          isFiltered: false,
        });
      }

      res.json({
        reply: noticeReply,
        isConfigNotice: true,
      });
      return;
    }

    // 2. Build multi-turn conversational context from Database (Memory)
    const contents: Array<{ role: "user" | "model"; parts: [{ text: string }] }> = [];

    if (chatId) {
      const pastMessages = await getMessagesByChatId(chatId);
      const recentContext = pastMessages.slice(-15);
      for (const m of recentContext) {
        contents.push({
          role: m.sender === "user" ? "user" : "model",
          parts: [{ text: m.text }],
        });
      }
    } else {
      contents.push({
        role: "user",
        parts: [{ text: message }],
      });
    }

    // 3. Call Google Gemini API
    const ai = new GoogleGenAI({ apiKey });
    const targetModel = process.env.GEMINI_MODEL || "gemini-3.8-flash";

    let response;
    try {
      response = await ai.models.generateContent({
        model: targetModel,
        contents: contents.length > 0 ? (contents as unknown as string) : message,
      });
    } catch (modelErr: unknown) {
      console.warn(`Model ${targetModel} failed, trying fallback model...`, modelErr);
      response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: contents.length > 0 ? (contents as unknown as string) : message,
      });
    }

    const reply = response.text || "No response received from Google Gemini.";

    // Save bot reply to database
    if (chatId) {
      await insertMessage({
        id: `bot_${randomUUID()}`,
        chatId,
        sender: "bot",
        text: reply,
        isFiltered: false,
      });
    }

    res.json({ reply, filtered: false });
  } catch (error: unknown) {
    console.error("Gemini API error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal error occurred";
    res.status(500).json({
      reply: `⚠️ Error communicating with Google Gemini API: ${errorMessage}`,
      error: true,
    });
  }
}
