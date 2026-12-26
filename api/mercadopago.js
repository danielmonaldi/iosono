export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Método no permitido" });
  }

  const mpAccessToken = (process.env.MP_ACCESS_TOKEN || "").trim();
  if (!mpAccessToken) {
    return res.status(503).json({
      ok: false,
      configured: false,
      error: "Falta configurar MP_ACCESS_TOKEN en las variables de entorno de Vercel."
    });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const { campId, title, amountArs, payerEmail, origin } = body;

    const unitPrice = Number(amountArs);
    if (!campId || !title || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      return res.status(400).json({ ok: false, error: "Datos de pago inválidos." });
    }

    const baseOrigin = origin || `https://${req.headers.host || "iosono-app.vercel.app"}`;

    const preferencePayload = {
      items: [
        {
          id: String(campId),
          title: String(title).slice(0, 200),
          quantity: 1,
          currency_id: "ARS",
          unit_price: Math.round(unitPrice)
        }
      ],
      external_reference: String(campId),
      back_urls: {
        success: `${baseOrigin}/?mp_status=approved&camp_id=${encodeURIComponent(campId)}`,
        pending: `${baseOrigin}/?mp_status=pending&camp_id=${encodeURIComponent(campId)}`,
        failure: `${baseOrigin}/?mp_status=failure&camp_id=${encodeURIComponent(campId)}`
      },
      notification_url: `${baseOrigin}/api/mp-webhook`,
      auto_return: "approved",
      statement_descriptor: "IO SONO"
    };

    if (payerEmail && String(payerEmail).includes("@")) {
      preferencePayload.payer = { email: String(payerEmail).trim() };
    }

    const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(preferencePayload)
    });

    const mpData = await mpRes.json();
    if (!mpRes.ok || !mpData?.init_point) {
      return res.status(mpRes.status || 502).json({
        ok: false,
        error: mpData?.message || "Mercado Pago rechazó la creación de la preferencia."
      });
    }

    return res.status(200).json({
      ok: true,
      preference_id: mpData.id,
      init_point: mpData.init_point,
      sandbox_init_point: mpData.sandbox_init_point
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Error conectando con Mercado Pago." });
  }
}
