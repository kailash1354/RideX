// server only: make Zego token04, secret never goes to browser
import crypto from "crypto";

// token04 = "04" + base64(expire + iv + encrypted json)
// json holds app_id, user_id, nonce, ctime, expire, payload
export function generateZegoToken(appId: number, userId: string, secret: string, seconds = 3600) {
  // aes-256 key must be exactly 32 chars, fail clear not cryptic
  if (!secret || secret.length !== 32) {
    throw new Error("ZEGO_SERVER_SECRET must be 32 characters");
  }
  const now = Math.floor(Date.now() / 1000);
  const expire = now + seconds;
  const body = JSON.stringify({
    app_id: appId,
    user_id: userId,
    nonce: crypto.randomInt(-2147483648, 2147483647),
    ctime: now,
    expire,
    payload: "",
  });
  // random 16 char iv, aes-256-cbc with the 32 char secret
  const iv = crypto.randomBytes(8).toString("hex");
  const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(secret), Buffer.from(iv));
  const encrypted = Buffer.concat([cipher.update(body, "utf8"), cipher.final()]);
  // pack: expire(8 bytes) + iv length(2) + iv + cipher length(2) + cipher
  const head = Buffer.alloc(8);
  head.writeBigInt64BE(BigInt(expire));
  const ivLen = Buffer.alloc(2);
  ivLen.writeUInt16BE(iv.length);
  const cipherLen = Buffer.alloc(2);
  cipherLen.writeUInt16BE(encrypted.length);
  const packed = Buffer.concat([head, ivLen, Buffer.from(iv), cipherLen, encrypted]);
  return "04" + packed.toString("base64");
}
