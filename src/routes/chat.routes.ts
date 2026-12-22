import { Router } from "express";
import { sendChatMessage } from "../controllers/chat.controller";
import { requireAuth, verifyOptionalChatOwnership } from "../middlewares/auth";
import {
  validateChatMessage,
  keywordFilterMiddleware,
} from "../middlewares/keywordFilter";

export const chatRouter = Router();

chatRouter.post(
  "/",
  requireAuth,
  validateChatMessage,
  verifyOptionalChatOwnership,
  keywordFilterMiddleware,
  sendChatMessage
);
