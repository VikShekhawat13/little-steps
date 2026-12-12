import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytes } from 'expo-crypto';

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** UUIDv7: 48-bit Unix ms timestamp + random bits. Sortable by creation time, safe across devices. */
export function uuidv7(now: number = Date.now(), random: Uint8Array = getRandomBytes(10)): string {
  const bytes = new Uint8Array(16);
  let ts = now;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  bytes.set(random.subarray(0, 10), 6);
  bytes[6] = 0x70 | (bytes[6] & 0x0f); // version 7
  bytes[8] = 0x80 | (bytes[8] & 0x3f); // RFC 4122 variant
  const h = hex(bytes);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The same UUID every time for the same text. Lets two phones create the same ready-made row. */
export async function stableId(text: string): Promise<string> {
  const h = await digestStringAsync(CryptoDigestAlgorithm.SHA256, text);
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function randomHex(byteCount: number): string {
  return hex(getRandomBytes(byteCount));
}
