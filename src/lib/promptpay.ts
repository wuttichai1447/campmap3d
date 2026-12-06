/** EMVCo "Thai QR" payload for PromptPay (phone, national ID / tax ID, or e-wallet). */

function field(id: string, value: string) {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function isValidPromptPayId(id: string) {
  const digits = id.replace(/\D/g, "");
  return [10, 13, 15].includes(digits.length);
}

export function promptPayPayload(id: string, amount?: number) {
  const digits = id.replace(/\D/g, "");
  let target: string;
  let tag: string;
  if (digits.length === 10) {
    tag = "01";
    target = `0066${digits.slice(1)}`.padStart(13, "0");
  } else if (digits.length === 13) {
    tag = "02";
    target = digits;
  } else {
    tag = "03";
    target = digits;
  }
  const merchant = field("00", "A000000677010111") + field(tag, target);
  const body =
    field("00", "01") +
    field("01", amount ? "12" : "11") +
    field("29", merchant) +
    field("53", "764") +
    (amount ? field("54", amount.toFixed(2)) : "") +
    field("58", "TH") +
    "6304";
  return body + crc16(body);
}

export function qrImageUrl(data: string, size = 240) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
}
