import { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";
import { checkKeywordFilter, DEFAULT_BLOCKED_KEYWORDS } from "../utils/filter";
import { insertMessage } from "../config/db";

/**
 * Validates that req.body.message is a non-empty string.
 */
export function validateChatMessage(req: Request, res: Response, next: NextFunction): void {
  const { message } = req.body ?? {};
  if (!message || typeof message !== "string") {
    res.status(400).json({ error: "A valid message string is required." });
    return;
  }
  next();
}

/**
 * Checks incoming chat prompts against blocked keywords before calling Gemini.
 */
export async function keywordFilterMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { message, chatId, customKeywords, filterEnabled = true } = req.body ?? {};

    if (!filterEnabled) {
      next();
      return;
    }

    const keywordsToCheck =
      Array.isArray(customKeywords) && customKeywords.length > 0
        ? customKeywords
        : DEFAULT_BLOCKED_KEYWORDS;

    const filterResult = checkKeywordFilter(message, keywordsToCheck);
    if (!filterResult.blocked) {
      next();
      return;
    }

    const filteredReply = `⚠️ Message filtered: Your prompt was blocked because it contains the restricted keyword "${filterResult.matchedKeyword}".`;

    if (chatId) {
      await insertMessage({
        id: `user_${randomUUID()}`,
        chatId,
        sender: "user",
        text: message,
      });

      await insertMessage({
        id: `bot_${randomUUID()}`,
        chatId,
        sender: "bot",
        text: filteredReply,
        isFiltered: true,
      });
    }

    res.json({
      reply: filteredReply,
      filtered: true,
      matchedKeyword: filterResult.matchedKeyword,
    });
  } catch (error) {
    next(error);
  }
}
