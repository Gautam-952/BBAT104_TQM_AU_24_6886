import express from "express";
import {
  register,
  login,
  getMe,
  updatePreferences,
} from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";

const authRouter = express.Router();

authRouter.post("/register", register);
authRouter.post("/login", login);
authRouter.get("/me", authenticate, getMe);
authRouter.put("/preferences", authenticate, updatePreferences);

export default authRouter;
