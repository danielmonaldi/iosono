export default async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "Método no permitido" });
  }

  const mpAccessToken = (process.env.MP_ACCESS_TOKEN || "").trim();
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "https://whvafphwpkastjkcjrzs.supabase.co").trim();
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    "sb_publishable_Cv54UnrSd6dQgQN7FYrPqA_fuUj77A5"
  ).trim();

  if (!mpAccessToken) {
    return res.status(503).json({ ok: false, error: "MP_ACCESS_TOKEN no configurado." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const topic = body?.type || req.query?.type || req.query?.topic;
    const paymentId = body?.data?.id || req.query?.["data.id"] || req.query?.id;

    // Confirmar recepción a Mercado Pago si no es evento de pago
    if (!paymentId || (topic && topic !== "payment")) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` }
    });
    if (!mpRes.ok) {
      return res.status(200).json({ ok: false, error: "No se pudo consultar el pago en MP" });
    }

    const payment = await mpRes.json();
    const campId = payment?.external_reference;
    const status = payment?.status;

    if (!campId) {
      return res.status(200).json({ ok: true, note: "Pago sin external_reference" });
    }

    if (status === "approved") {
      // Buscar la campaña existente en Supabase para actualizar su JSONB preservando datos
      const selectRes = await fetch(
        `${supabaseUrl}/rest/v1/marketplace_campaigns?id=eq.${encodeURIComponent(campId)}&select=id,data`,
        {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`
          }
        }
      );

      let existingData = {};
      if (selectRes.ok) {
        const rows = await selectRes.json();
        if (Array.isArray(rows) && rows[0]?.data) {
          existingData = rows[0].data;
        }
      }

      const updatedData = {
        ...existingData,
        id: campId,
        estado: "propuesta_pendiente",
        mp_status: "in_escrow_authorized",
        mp_payment_id: String(payment.id)
      };

      await fetch(`${supabaseUrl}/rest/v1/marketplace_campaigns?id=eq.${encodeURIComponent(campId)}`, {
        method: "PATCH",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify({
          estado: "propuesta_pendiente",
          data: updatedData,
          updated_at: new Date().toISOString()
        })
      });
    }

    return res.status(200).json({ ok: true, campId, status });
  } catch (err) {
    return res.status(200).json({ ok: false, error: "Error procesando webhook de Mercado Pago" });
  }
}
