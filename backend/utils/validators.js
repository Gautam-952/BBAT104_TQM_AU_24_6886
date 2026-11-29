export const NAME_REGEX = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
export const PHONE_REGEX = /^[6-9]\d{9}$/;
export const REPEATED_DIGITS_REGEX = /^(\d)\1{9}$/;

export const NAME_ERROR_MSG = "Name must contain only letters and spaces";
export const PHONE_ERROR_MSG = "Enter a valid 10-digit mobile number";

export function normalizeName(name) {
  return String(name ?? "").trim();
}

export function isValidName(name) {
  const cleaned = normalizeName(name);
  return (
    cleaned.length >= 2 &&
    cleaned.length <= 60 &&
    NAME_REGEX.test(cleaned)
  );
}

export function normalizePhone(phone) {
  return String(phone ?? "")
    .trim()
    .replace(/[\s-]+/g, "");
}

export function isValidIndianPhone(phone) {
  const cleaned = normalizePhone(phone);
  return (
    PHONE_REGEX.test(cleaned) && !REPEATED_DIGITS_REGEX.test(cleaned)
  );
}
