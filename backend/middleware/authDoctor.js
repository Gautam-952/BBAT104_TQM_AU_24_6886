import { authenticate, authorizeRoles } from "./auth.js";

const authDoctor = (req, res, next) => {
  authenticate(req, res, () => {
    authorizeRoles("Doctor")(req, res, next);
  });
};

export default authDoctor;
