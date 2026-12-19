import { Router } from "express";
import { chatRouter } from "./chat.routes";
import { chatsRouter } from "./chats.routes";
import { messagesRouter } from "./messages.routes";

export const apiRouter = Router();

apiRouter.use("/chat", chatRouter);
apiRouter.use("/chats", chatsRouter);
apiRouter.use("/messages", messagesRouter);
