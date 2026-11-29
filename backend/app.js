import express from "express";
import cors from "cors";
import "dotenv/config";
import adminRouter from "./routes/adminRoute.js";
import doctorRouter from "./routes/doctorRoute.js";
import userRouter from "./routes/userRoute.js";
import authRouter from "./routes/authRoute.js";
import usersRouter from "./routes/usersRoute.js";
import patientsRouter from "./routes/patientsRoute.js";
import appointmentsRouter from "./routes/appointmentsRoute.js";
import consultationRouter from "./routes/consultationRoute.js";
import billingRouter from "./routes/billingRoute.js";
import dashboardRouter from "./routes/dashboardRoute.js";
import doctorsRouter from "./routes/doctorsRoute.js";
import facilityRouter from "./routes/facilityRoute.js";

export const createApp = () => {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  // Unified Auth & RBAC API Endpoints
  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/patients", patientsRouter);
  app.use("/api/appointments", appointmentsRouter);
  app.use("/api/consultations", consultationRouter);
  app.use("/api/billing", billingRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/doctors", doctorsRouter);
  app.use("/api/facilities", facilityRouter);

  // Baseline HMS Routes (protected via unified JWT + RBAC middleware)
  app.use("/api/admin", adminRouter);
  app.use("/api/doctor", doctorRouter);
  app.use("/api/user", userRouter);

  app.get("/", (req, res) => {
    res.status(200).json({
      success: true,
      message: "ArogyaCare HMS API Working (4-Role JWT & Q03 Usability)",
    });
  });

  return app;
};

export default createApp;
