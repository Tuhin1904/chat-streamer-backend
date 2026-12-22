import { Router } from "express";
import {
  listChats,
  createNewChat,
  getChat,
  removeChat,
  renameChat,
} from "../controllers/chats.controller";
import { requireAuth } from "../middlewares/auth";

export const chatsRouter = Router();

chatsRouter.use(requireAuth);

chatsRouter.get("/", listChats);
chatsRouter.post("/", createNewChat);
chatsRouter.get("/:id", getChat);
chatsRouter.delete("/:id", removeChat);
chatsRouter.patch("/:id", renameChat);
