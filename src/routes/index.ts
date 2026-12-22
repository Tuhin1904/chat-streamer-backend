import { Router } from "express";
import { authRouter } from "./auth.routes";
import { chatRouter } from "./chat.routes";
import { chatsRouter } from "./chats.routes";
import { messagesRouter } from "./messages.routes";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/chat", chatRouter);
apiRouter.use("/chats", chatsRouter);
apiRouter.use("/messages", messagesRouter);
