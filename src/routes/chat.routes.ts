import { Router } from "express";
import { sendChatMessage } from "../controllers/chat.controller";
import {
  validateChatMessage,
  keywordFilterMiddleware,
} from "../middlewares/keywordFilter";

export const chatRouter = Router();

chatRouter.post("/", validateChatMessage, keywordFilterMiddleware, sendChatMessage);
