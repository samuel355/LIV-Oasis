const PHONE_PATTERN = /^[0-9+().\s-]+$/;
const MIN_PHONE_DIGITS = 10;
const MAX_PHONE_DIGITS = 15;

export function isValidPhoneNumber(value: string | undefined | null) {
  const phone = value?.trim() ?? "";
  const digits = phone.replace(/\D/g, "");
  return (
    phone === "" ||
    (PHONE_PATTERN.test(phone) &&
      digits.length >= MIN_PHONE_DIGITS &&
      digits.length <= MAX_PHONE_DIGITS)
  );
}
