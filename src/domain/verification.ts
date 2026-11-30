/** Local device verification flow.
 * NOTE: A real SMS/OTP provider is required before this can verify ownership of a phone number.
 * This implementation generates a code and exposes it to the team admin in-app; it is explicitly
 * a demonstration gate, not proof of phone ownership.
 */
const KEY = "runova.otp.v1";

interface OtpRecord { phone: string; code: string; expires: number }

export function requestOtp(phone: string): string {
  if (!/^\d{10}$/.test(phone)) throw new Error("Enter a valid 10-digit mobile number.");
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const record: OtpRecord = { phone, code, expires: Date.now() + 5 * 60 * 1000 };
  localStorage.setItem(KEY, JSON.stringify(record));
  return code;
}

export function verifyOtp(phone: string, code: string): boolean {
  try {
    const record = JSON.parse(localStorage.getItem(KEY) ?? "null") as OtpRecord | null;
    if (!record || record.phone !== phone || record.expires < Date.now()) return false;
    if (record.code !== code.trim()) return false;
    localStorage.removeItem(KEY);
    return true;
  } catch { return false; }
}
