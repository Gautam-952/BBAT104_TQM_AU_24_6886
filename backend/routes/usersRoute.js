import express from "express";
import {
  listUsers,
  createUserByAdmin,
  updateUserByAdmin,
  deleteUserByAdmin,
} from "../controllers/usersController.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";

const usersRouter = express.Router();

usersRouter.use(authenticate, authorizeRoles("Admin"));

usersRouter.get("/", listUsers);
usersRouter.post("/", createUserByAdmin);
usersRouter.put("/:id", updateUserByAdmin);
usersRouter.delete("/:id", deleteUserByAdmin);

export default usersRouter;
