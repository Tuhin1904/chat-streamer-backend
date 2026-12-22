import { Router } from "express";
import { listMessages, createMessage } from "../controllers/messages.controller";
import { requireAuth } from "../middlewares/auth";

export const messagesRouter = Router();

messagesRouter.use(requireAuth);

messagesRouter.get("/", listMessages);
messagesRouter.post("/", createMessage);
