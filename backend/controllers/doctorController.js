import doctorModel from "../model/doctorModel.js";
import User from "../models/User.js";

const changeAvailabilities = async (req, res) => {
  try {
    const { docId } = req.body;
    const docData = await doctorModel.findById(docId);
    if (!docData) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found" });
    }
    await doctorModel.findByIdAndUpdate(docId, {
      available: !docData.available,
    });
    res.json({ success: true, message: "Availability Changed Successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

const doctorList = async (req, res) => {
  try {
    const { search, speciality, available } = req.query;
    const filter = {};
    if (
      speciality &&
      speciality.trim().toLowerCase() !== "all" &&
      speciality.trim().toLowerCase() !== "all specialties"
    ) {
      const escaped = speciality
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.speciality = new RegExp(`^${escaped}$`, "i");
    }
    if (available === "true") filter.available = true;
    if (available === "false") filter.available = false;

    let doctors = await doctorModel
      .find(filter)
      .select("-password")
      .sort({ date: -1, _id: -1 })
      .lean();

    const docUsers = await User.find({ role: "Doctor" })
      .select("doctorId email phone")
      .lean();
    const userByDocId = new Map(
      docUsers.map((u) => [String(u.doctorId || ""), u])
    );
    const userByEmail = new Map(
      docUsers.map((u) => [String(u.email || "").toLowerCase(), u])
    );

    doctors = doctors.map((d) => {
      const linked =
        userByDocId.get(String(d._id)) ||
        userByEmail.get(String(d.email || "").toLowerCase());
      return {
        ...d,
        available: d.available !== false,
        fees: d.fees ?? d.fee ?? 600,
        fee: d.fee ?? d.fees ?? 600,
        phone: d.phone || linked?.phone || "",
        userId: d.userId || linked?._id || null,
      };
    });

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      doctors = doctors.filter(
        (d) =>
          (d.name || "").toLowerCase().includes(q) ||
          (d.speciality || "").toLowerCase().includes(q) ||
          (d.degree || "").toLowerCase().includes(q) ||
          (d.cabinCode || "").toLowerCase().includes(q)
      );
    }

    res.json({
      success: true,
      doctors,
      message: "Doctors List Fetched Successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export { changeAvailabilities, doctorList };
