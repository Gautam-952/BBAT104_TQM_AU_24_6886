import express from "express";
import {
  listUsers,
  createUserByAdmin,
  updateUserByAdmin,
  deleteUserByAdmin,
  getOwnProfile,
  updateOwnProfile,
} from "../controllers/usersController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const usersRouter = express.Router();

// Self-service profile endpoints for all authenticated roles (Patient cannot mutate uhid/role)
usersRouter.get("/profile", authenticate, getOwnProfile);
usersRouter.put("/profile", authenticate, updateOwnProfile);
usersRouter.patch("/profile", authenticate, updateOwnProfile);

// Admin-only user management
usersRouter.use(authenticate, authorizeRoles("Admin"));

usersRouter.get("/", listUsers);
usersRouter.post("/", createUserByAdmin);
usersRouter.put("/:id", updateUserByAdmin);
usersRouter.delete("/:id", deleteUserByAdmin);

export default usersRouter;
