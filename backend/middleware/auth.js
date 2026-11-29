import jwt from "jsonwebtoken";
import User from "../models/User.js";
import doctorModel from "../model/doctorModel.js";

export const getJwtSecret = () =>
  process.env.JWT_SECRET || "hms_bbat104_q03_jwt_secret_2026";

export const signUserToken = (user) => {
  const payload = {
    id: String(user._id),
    role: user.role,
    name: user.name,
    uhid: user.uhid || null,
  };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
};

const extractToken = (req) => {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (authHeader && typeof authHeader === "string") {
    if (authHeader.startsWith("Bearer ")) {
      return authHeader.slice(7).trim();
    }
    return authHeader.trim();
  }
  return req.headers.token || req.headers.atoken || req.headers.dtoken || null;
};

/**
 * Verifies JWT from Authorization: Bearer <token> and attaches req.user.
 */
export const authenticate = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Authentication token is required",
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || !decoded.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Invalid token payload",
      });
    }

    const user = await User.findById(decoded.id).select("-password").lean();
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: User no longer exists",
      });
    }

    let doctorProfileId = user.doctorId ? String(user.doctorId) : null;
    if (user.role === "Doctor" && !doctorProfileId) {
      const docProfile = await doctorModel
        .findOne({ email: user.email })
        .select("_id")
        .lean();
      if (docProfile) {
        doctorProfileId = String(docProfile._id);
      }
    }

    req.user = {
      id: String(user._id),
      _id: user._id,
      role: user.role,
      name: user.name,
      email: user.email,
      uhid: user.uhid || null,
      phone: user.phone || "",
      doctorId: doctorProfileId,
      doctorProfileId: doctorProfileId,
      preferences: user.preferences || {
        darkMode: false,
        theme: "Clinical Blue",
      },
    };

    // Maintain compatibility with legacy controllers expecting req.body.userId / docId
    if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) {
      if (user.role === "Patient" && !req.body.userId) {
        req.body.userId = req.user.id;
      }
      if (user.role === "Doctor" && doctorProfileId && !req.body.docId) {
        req.body.docId = doctorProfileId;
      }
    }

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized: " + (error.message || "Invalid token"),
    });
  }
};

/**
 * Frozen RBAC middleware: enforces that req.user.role is in allowedRoles.
 * Returns HTTP 403 Forbidden on any role violation.
 */
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: User not authenticated",
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      const isBilling = req.baseUrl === "/api/billing";
      const isBillingWrite =
        isBilling && (req.path.endsWith("/pay") || req.method === "POST");

      let message = `Forbidden: Role '${req.user.role}' is not permitted to perform this action`;
      if (isBillingWrite && req.user.role === "Patient") {
        message = "Forbidden: Patients cannot process or mark bills as paid";
      } else if (isBilling && req.path.endsWith("/pay")) {
        message = "Forbidden: Only Receptionist or Admin can process payments";
      }

      return res.status(403).json({
        success: false,
        message,
      });
    }
    next();
  };
};

export default { authenticate, authorizeRoles, signUserToken, getJwtSecret };
