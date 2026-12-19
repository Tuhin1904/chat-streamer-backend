import { Router } from "express";
import { listMessages, createMessage } from "../controllers/messages.controller";

export const messagesRouter = Router();

messagesRouter.get("/", listMessages);
messagesRouter.post("/", createMessage);
