import React, { useContext, useState } from "react";
import { AppContext } from "../context/AppContext";
import { assets } from "../assets/assets";
import api from "../api/axiosClient.js";
import { toast } from "react-toastify";
import { AiOutlineLoading3Quarters } from "react-icons/ai";
import {
  validateName,
  validatePhone,
  normalizePhone,
} from "../utils/validators.js";

const MyProfile = () => {
  const { userData, setUserData, backendUrl, token, loadUserProfileData } =
    useContext(AppContext);
  const [isEdit, setIsEdit] = useState(false);
  const [image, setImage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nameError, setNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const updateUserProfileData = async () => {
    const nErr = validateName(userData?.name);
    const pErr = validatePhone(userData?.phone, { required: false });
    setNameError(nErr);
    setPhoneError(pErr);
    if (nErr || pErr) {
      toast.error(nErr || pErr);
      return;
    }

    setLoading(true); // Start loading
    try {
      const formData = new FormData();
      formData.append("name", userData.name.trim());
      formData.append(
        "phone",
        userData.phone ? normalizePhone(userData.phone) : ""
      );
      formData.append("address", JSON.stringify(userData.address));
      formData.append("dob", userData.dob);
      formData.append("gender", userData.gender);
      image && formData.append("image", image);

      const { data } = await api.post("/api/user/update-profile", formData);

      if (data.success) {
        toast.success(data.message);
        await loadUserProfileData();
        setIsEdit(false);
        setImage(false);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error(error.message);
    } finally {
      setLoading(false); // End loading
    }
  };

  return (
    userData && (
      <div className="max-w-lg flex flex-col gap-2 text-md">
        {isEdit ? (
          <label htmlFor="image">
            <div className="inline-block relative cursor-pointer">
              <img
                src={image ? URL.createObjectURL(image) : userData.image}
                alt=""
                className="w-36 rounded opacity-75"
              />
              <img
                src={image ? "" : assets.upload_icon}
                alt=""
                className="w-10 absolute bottom-12 right-12"
              />
            </div>
            <input
              onChange={(e) => setImage(e.target.files[0])}
              type="file"
              id="image"
              hidden
            />
          </label>
        ) : (
          <img className="w-36 rounded" src={userData.image} alt="" />
        )}
        {isEdit ? (
          <div>
            <input
              type="text"
              className="bg-gray-50 dark:bg-slate-800 text-3xl font-medium max-w-60 mt-4 outline-primary border rounded px-2"
              value={userData.name}
              spellCheck={false}
              onChange={(e) => {
                setNameError(validateName(e.target.value));
                setUserData((prev) => ({ ...prev, name: e.target.value }));
              }}
            />
            {nameError && (
              <p className="text-xs text-rose-500 mt-1">{nameError}</p>
            )}
          </div>
        ) : (
          <p className="font-medium text-3xl text-neutral-800 dark:text-white mt-4">
            {userData.name}
          </p>
        )}
        <div className="flex items-center gap-2 mt-1">
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
            {userData.role}
          </span>
          {userData.uhid && (
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {userData.uhid}
            </span>
          )}
        </div>
        <hr className="bg-zinc-400 h-[1px] border-none" />
        <div>
          <p className="text-neutral-500 underline mt-3">CONTACT INFORMATION</p>
          <div className="grid grid-cols-[1fr_3fr] gap-y-2.5 mt-3 text-neutral-700">
            <p className="font-medium">Email Id:</p>
            <p className="text-blue-500">{userData.email}</p>
            <p className="font-medium">Phone:</p>
            {isEdit ? (
              <div>
                <input
                  type="tel"
                  className="bg-gray-100 dark:bg-slate-800 max-w-52 outline-primary border rounded px-2 py-1"
                  value={userData.phone || ""}
                  onChange={(e) => {
                    setPhoneError(
                      validatePhone(e.target.value, { required: false })
                    );
                    setUserData((prev) => ({ ...prev, phone: e.target.value }));
                  }}
                />
                {phoneError && (
                  <p className="text-xs text-rose-500 mt-1">{phoneError}</p>
                )}
              </div>
            ) : (
              <p className="text-blue-500">{userData.phone}</p>
            )}
            <p className="font-medium">Address:</p>
            {isEdit ? (
              <p>
                <input
                  type="text"
                  className="bg-gray-50 outline-primary"
                  value={userData.address.line1}
                  spellCheck={false}
                  onChange={(e) =>
                    setUserData((prev) => ({
                      ...prev,
                      address: { ...prev.address, line1: e.target.value },
                    }))
                  }
                />
                <br />
                <input
                  type="text"
                  value={userData.address.line2}
                  className="bg-gray-50 outline-primary"
                  spellCheck={false}
                  onChange={(e) =>
                    setUserData((prev) => ({
                      ...prev,
                      address: { ...prev.address, line2: e.target.value },
                    }))
                  }
                />
              </p>
            ) : (
              <p className="text-gray-500">
                {userData.address.line1}
                <br />
                {userData.address.line2}
              </p>
            )}
          </div>
        </div>
        <div>
          <p className="text-neutral-500 underline mt-3">BASIC INFORMATION</p>
          <div className="grid grid-cols-[1fr_3fr] gap-y-2.5 mt-3 text-neutral-700">
            <p className="font-medium">Gender:</p>
            {isEdit ? (
              <select
                onChange={(e) =>
                  setUserData((prev) => ({ ...prev, gender: e.target.value }))
                }
                value={userData.gender}
                className="max-w-20 bg-gray-100 outline-primary"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            ) : (
              <p className="text-gray-400">{userData.gender}</p>
            )}
            <p className="font-medium">Birthday:</p>
            {isEdit ? (
              <input
                type="date"
                value={userData.dob}
                className="max-w-28 bg-gray-100 outline-primary"
                onChange={(e) =>
                  setUserData((prev) => ({ ...prev, dob: e.target.value }))
                }
              />
            ) : (
              <p className="text-gray-400">{userData.dob}</p>
            )}
          </div>
        </div>
        <div className="mt-10">
          {isEdit ? (
            <button
              className="border border-primary px-8 py-2 rounded-full hover:text-white hover:bg-primary transition-all duration-300 flex items-center justify-center"
              onClick={updateUserProfileData}
              disabled={loading}
            >
              {loading ? (
                <AiOutlineLoading3Quarters className="animate-spin text-xl" />
              ) : (
                "Save Information"
              )}
            </button>
          ) : (
            <button
              className="border border-primary px-8 py-2 rounded-full hover:text-white hover:bg-primary transition-all duration-300"
              onClick={() => setIsEdit(true)}
            >
              Edit
            </button>
          )}
        </div>
      </div>
    )
  );
};

export default MyProfile;
