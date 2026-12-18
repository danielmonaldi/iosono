import crypto from "node:crypto";

function base32toBuffer(base32) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  const clean = String(base32 || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
  for (let i = 0; i < clean.length; i++) {
    const val = chars.indexOf(clean.charAt(i));
    if (val === -1) continue;
    bits += val.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function verifyTOTP(token, secret) {
  const cleanToken = String(token || "").replace(/\s+/g, "").trim();
  if (!/^\d{6}$/.test(cleanToken)) return false;

  const keyBuffer = base32toBuffer(secret);
  if (!keyBuffer.length) return false;

  const timeStep = 30;
  const epoch = Math.floor(Date.now() / 1000);
  const currentCounter = Math.floor(epoch / timeStep);

  for (const offset of [0, -1, 1, -2, 2]) {
    const counter = BigInt(currentCounter + offset);
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(counter, 0);

    const signature = crypto.createHmac("sha1", keyBuffer).update(buffer).digest();
    const sigOffset = signature[signature.length - 1] & 0x0f;
    const binaryCode =
      ((signature[sigOffset] & 0x7f) << 24) |
      ((signature[sigOffset + 1] & 0xff) << 16) |
      ((signature[sigOffset + 2] & 0xff) << 8) |
      (signature[sigOffset + 3] & 0xff);

    const codeStr = (binaryCode % 1000000).toString().padStart(6, "0");
    if (codeStr === cleanToken) return true;
  }
  return false;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Método no permitido" });
  }

  const adminUser = (process.env.ADMIN_USERNAME || "").trim().toLowerCase();
  const adminPass = process.env.ADMIN_PASSWORD || "";
  const admin2FASecret = (process.env.ADMIN_2FA_SECRET || "").trim();

  if (!adminUser || !adminPass || !admin2FASecret) {
    return res.status(503).json({
      ok: false,
      configured: false,
      error: "Faltan configurar ADMIN_USERNAME, ADMIN_PASSWORD o ADMIN_2FA_SECRET en Vercel."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const { step, username, password, code } = body;

    const cleanInputUser = String(username || "").trim().toLowerCase();
    const inputPass = String(password || "");

    const credsOk = safeEqual(cleanInputUser, adminUser) && safeEqual(inputPass, adminPass);
    if (!credsOk) {
      return res.status(401).json({ ok: false, error: "Usuario o contraseña incorrectos." });
    }

    if (step === "credentials") {
      return res.status(200).json({ ok: true, requires2FA: true });
    }

    if (step === "2fa") {
      const valid2FA = verifyTOTP(code, admin2FASecret);
      if (!valid2FA) {
        return res.status(401).json({
          ok: false,
          error: "Código de Google Authenticator inválido o expirado."
        });
      }

      return res.status(200).json({
        ok: true,
        user: {
          id: "1cf561b6-44c3-4eb6-b55b-1b9499f5027c",
          role: "admin",
          name: "Daniel Monaldi",
          email: "danielmonaldi@gmail.com",
          isAuthenticated: true,
          isMaster: true,
          is2FAVerified: true
        }
      });
    }

    return res.status(400).json({ ok: false, error: "Paso inválido." });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Error interno verificando credenciales." });
  }
}
