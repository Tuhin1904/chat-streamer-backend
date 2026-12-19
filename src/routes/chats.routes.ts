import { Router } from "express";
import {
  listChats,
  createNewChat,
  getChat,
  removeChat,
  renameChat,
} from "../controllers/chats.controller";

export const chatsRouter = Router();

chatsRouter.get("/", listChats);
chatsRouter.post("/", createNewChat);
chatsRouter.get("/:id", getChat);
chatsRouter.delete("/:id", removeChat);
chatsRouter.patch("/:id", renameChat);
