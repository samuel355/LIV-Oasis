const PHONE_PATTERN = /^[0-9+().\s-]+$/;

export function isValidPhoneNumber(value: string | undefined | null) {
  const phone = value?.trim() ?? "";
  return (
    phone === "" ||
    (/\d/.test(phone) && PHONE_PATTERN.test(phone))
  );
}
