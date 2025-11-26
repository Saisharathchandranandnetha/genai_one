// Update to ESM exports for Base44 utilities
export const CHARSET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefgh";

export function encodeBytes(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    const v = bytes[i];
    const q = Math.floor(v / 44);
    const r = v % 44;
    out += CHARSET[q] + CHARSET[r];
  }
  return out;
}

export function decodeToBytes(str) {
  const bytes = new Uint8Array(str.length / 2);
  for (let i = 0, bi = 0; i < str.length; i += 2, bi++) {
    const q = CHARSET.indexOf(str[i]);
    const r = CHARSET.indexOf(str[i + 1]);
    if (q < 0 || r < 0) throw new Error("Invalid Base44 input");
    bytes[bi] = q * 44 + r;
  }
  return bytes;
}

export function encodeString(str) {
  const enc = new TextEncoder();
  return encodeBytes(enc.encode(str));
}

export function decodeString(str) {
  const dec = new TextDecoder();
  return dec.decode(decodeToBytes(str));
}

export function encodeBool(b) {
  return encodeString(b ? "1" : "0");
}

export function decodeBool(str) {
  return decodeString(str) === "1";
}

export function encodeNumber(n) {
  return encodeString(String(n));
}

export function decodeNumber(str) {
  const s = decodeString(str);
  const n = Number(s);
  if (Number.isNaN(n)) throw new Error("Invalid number in Base44");
  return n;
}