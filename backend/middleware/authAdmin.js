import { authenticate, authorizeRoles } from "./auth.js";

const authAdmin = (req, res, next) => {
  authenticate(req, res, () => {
    authorizeRoles("Admin")(req, res, next);
  });
};

export default authAdmin;
