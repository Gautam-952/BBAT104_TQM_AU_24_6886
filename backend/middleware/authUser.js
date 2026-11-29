import { authenticate } from "./auth.js";

const authUser = (req, res, next) => {
  authenticate(req, res, next);
};

export default authUser;
