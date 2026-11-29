import mongoose from "mongoose";
import { isValidName, NAME_ERROR_MSG } from "../utils/validators.js";

const doctorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, NAME_ERROR_MSG],
      trim: true,
      validate: {
        validator: (v) => isValidName(v),
        message: NAME_ERROR_MSG,
      },
    },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    image: { type: String, required: true },
    speciality: { type: String, required: true },
    degree: { type: String, required: true },
    experience: { type: String, required: true },
    about: { type: String, required: true },
    available: { type: Boolean, default: true },
    fee: { type: Number, required: true, min: 0 },
    fees: { type: Number, min: 0 },
    cabinCode: { type: String, default: "" },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    phone: { type: String, default: "" },
    address: { type: Object, required: true },
    date: { type: Number, required: true },
    slots_booked: { type: Object, default: {} },
  },
  { minimize: false }
);

doctorSchema.pre("validate", function (next) {
  if (this.fees == null && this.fee != null) {
    this.fees = this.fee;
  } else if (this.fee == null && this.fees != null) {
    this.fee = this.fees;
  }
  next();
});

const doctorModel =
  mongoose.models.doctor || mongoose.model("doctor", doctorSchema);

export default doctorModel;
