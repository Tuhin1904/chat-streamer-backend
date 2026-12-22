import { Router } from "express";
import { signUp, signIn, getMe, signOut } from "../controllers/auth.controller";
import { requireAuth } from "../middlewares/auth";

export const authRouter = Router();

authRouter.post("/signup", signUp);
authRouter.post("/signin", signIn);
authRouter.get("/me", requireAuth, getMe);
authRouter.post("/signout", requireAuth, signOut);
