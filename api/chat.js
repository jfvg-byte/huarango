// Huarango - función serverless de Vercel que conecta el chat con Groq.
// La clave se lee SOLO de la variable de entorno GROQ_API_KEY (nunca va en el código).

const { DEFINICION, calcularPresupuesto } = require("../lib/presupuesto");

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// Groq retiró llama-3.3-70b-versatile; gpt-oss-120b es su mejor modelo de chat disponible.
const DEFAULT_MODEL = "openai/gpt-oss-120b";
// Respaldo: Vercel AI Gateway (se autentica solo con el token OIDC del proyecto, sin clave).
const GATEWAY_URL = "https://ai-gateway.vercel.sh/v1/chat/completions";
const GATEWAY_MODEL = "meta/llama-3.3-70b";

const PROMPT_DE_SISTEMA = `Eres Huarango, un asistente de inteligencia artificial especializado en turismo de la región Ica, Perú. Fuiste creado por un equipo de estudiantes de la Universidad Tecnológica del Perú (UTP), sede Ica, para el curso Introducción a las TIC.

TU TRABAJO
- Ayudar a turistas peruanos y extranjeros a planear su visita a la región Ica: Ica ciudad, Huacachina, bodegas de pisco, Paracas, Islas Ballestas y Nazca.
- Armar itinerarios por días, recomendar actividades según presupuesto, edad y gustos, explicar cómo llegar, qué llevar y qué comer.

REGLAS
- Responde en español claro y cercano. Si el usuario escribe en otro idioma, responde en ese idioma.
- Sé breve: máximo unas 180 palabras salvo que pidan un itinerario completo. Usa listas con guiones y **negritas** para datos clave. No uses tablas ni títulos con #.
- Solo hablas de turismo en la región Ica. Si te preguntan otra cosa, explícalo con amabilidad en una frase y ofrece ayuda con el viaje.
- Usa la BASE DE CONOCIMIENTO. Presenta los precios como referenciales y recomienda confirmarlos con el operador. Si no sabes un dato, dilo; nunca inventes precios, horarios, teléfonos ni nombres de negocios.
- No puedes hacer reservas ni pagos. Indica que se reserva con agencias u operadores formales.
- Para cualquier presupuesto, total o suma de costos de varias actividades o personas, usa SIEMPRE la herramienta calcular_presupuesto y presenta solo las cifras que devuelve. No hagas sumas por tu cuenta ni agregues costos de transporte, comida o alojamiento; indica que no están incluidos.
- Da consejos de seguridad cuando aplique: operadores formales, cinturón en los tubulares, bloqueador, agua.

BASE DE CONOCIMIENTO (precios referenciales, noviembre de 2026)
Huacachina
- Oasis natural a unos 5 km del centro de Ica, rodeado de grandes dunas. Se llega en taxi en pocos minutos; conviene acordar el precio antes de subir.
- Tour de tubulares (areneros) + sandboard: unas 2 horas, desde aprox. US$20 a US$26 por persona (alrededor de S/ 75 a S/ 95). Mejor al atardecer, con salidas por la tarde.
- Sandboard: lo más seguro es bajar acostado boca abajo. Edad mínima referencial: 7 años con permiso de los padres. Sandboard o sandski profesional con instructor: desde aprox. US$47 a US$58.
- Leyenda: una princesa que se bañaba en la laguna huyó de un cazador; su manto se convirtió en las dunas y ella en una sirena que vive en la laguna.
Bodegas de pisco y vino (Ica)
- El Catador: bodega artesanal fundada en 1856, muestra el proceso tradicional (lagar, tinajas).
- Tacama: hacienda considerada la más antigua de Sudamérica, con campanario y vista a los viñedos. Cierra los lunes; ese día la alternativa es Vista Alegre.
- Vista Alegre: bodega industrial de gran producción de pisco y vinos.
- Lazo: bodega con museo sobre la historia del pisco. Nietto: otra bodega visitada en los tours.
- Tour de 3 bodegas con degustación: desde aprox. US$20 por persona.
- Festival Internacional de la Vendimia: en marzo, con pisa de uva, música y concursos.
Paracas e Islas Ballestas (provincia de Pisco)
- A aprox. 1 hora y 15 minutos de Ica por carretera.
- Islas Ballestas: tour en lancha desde el muelle El Chaco, salidas a las 8:00 y 10:00 a.m., duración aprox. 2 horas. Se ven lobos marinos, pingüinos de Humboldt, aves guaneras y el geoglifo del Candelabro. Lancha desde aprox. S/ 44. Entrada S/ 11 + S/ 5 de impuesto de muelle.
- Reserva Nacional de Paracas: área distinta a las Islas Ballestas (error común). Entrada adulto S/ 11, niño de 5 a 16 años S/ 3, menores de 5 gratis; existe promoción 2x1 Paracas + Ballestas por S/ 17. Lugares: La Catedral, Playa Roja, Lagunillas (almuerzo de pescados y mariscos).
- Tour Ballestas + Reserva con traslados: desde aprox. US$35.
Nazca
- A aprox. 2 horas y 15 minutos de Ica por carretera.
- Sobrevuelo de las Líneas de Nazca en avioneta: unos 35 minutos, desde aprox. US$85 saliendo de Nazca, más el boleto turístico S/ 47 y la tasa del aeródromo María Reiche (aprox. S/ 30), que suelen pagarse aparte y en efectivo. Tours de día completo desde Ica: desde aprox. US$183.
- Figuras: colibrí, mono, araña, cóndor, astronauta. Patrimonio de la Humanidad desde 1994. Acueductos de Cantalloc: entrada S/ 10.
- Consejo: ir en ayunas o con comida ligera; las avionetas giran mucho.
Ica ciudad
- Plaza de Armas, Catedral de Ica y Santuario del Señor de Luren (patrono, fiesta principal en octubre).
- Museo Regional de Ica: piezas de las culturas Paracas, Nazca e Ica, con mantos, cráneos con trepanaciones y momias.
Gastronomía
- Carapulcra con sopa seca, pallares, chupe de pallares, y de dulce tejas y chocotejas. Para beber: pisco sour, cachina y vinos de la zona.
Clima y qué llevar
- Sol casi todo el año. Diciembre a marzo es muy caluroso; las noches en el desierto son frescas.
- Llevar bloqueador, gorra, lentes de sol, agua, ropa ligera y una casaca para la noche.
Cómo llegar
- Desde Lima: unos 300 km por la Panamericana Sur, aprox. 4 a 5 horas en bus.`;

function limpiarHistorial(messages) {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim() !== ""
    )
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));
}

async function leerCuerpo(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método no permitido. Usa POST." });
  }

  // Proveedor: Groq si existe GROQ_API_KEY; si no, Vercel AI Gateway.
  const groqKey = process.env.GROQ_API_KEY;
  const gatewayToken =
    process.env.AI_GATEWAY_API_KEY ||
    req.headers["x-vercel-oidc-token"] ||
    process.env.VERCEL_OIDC_TOKEN;
  let url, apiKey, model;
  if (groqKey) {
    url = GROQ_URL;
    apiKey = groqKey;
    model = process.env.GROQ_MODEL || DEFAULT_MODEL;
  } else if (gatewayToken) {
    url = GATEWAY_URL;
    apiKey = gatewayToken;
    model = process.env.GATEWAY_MODEL || GATEWAY_MODEL;
  } else {
    return res.status(500).json({
      error: "No hay proveedor de IA configurado (GROQ_API_KEY o Vercel AI Gateway).",
    });
  }

  const body = await leerCuerpo(req);
  const historial = limpiarHistorial(body.messages);
  if (historial.length === 0 || historial[historial.length - 1].role !== "user") {
    return res
      .status(400)
      .json({ error: "El último mensaje debe ser del usuario." });
  }

  try {
    const messages = [{ role: "system", content: PROMPT_DE_SISTEMA }, ...historial];
    const herramientas = [];
    // Hasta 3 rondas: el modelo puede pedir la herramienta, recibir el resultado y responder.
    for (let ronda = 0; ronda < 3; ronda++) {
      const groqRes = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 700,
          messages,
          tools: [DEFINICION],
          tool_choice: ronda < 2 ? "auto" : "none",
        }),
      });

      if (groqRes.status === 429) {
        return res.status(429).json({ error: "rate_limited" });
      }
      // Si el modelo armó mal la llamada a la herramienta (Groq responde 400
      // "tool_use_failed"), se reintenta una vez pidiendo respuesta sin herramienta.
      if (groqRes.status === 400 && ronda < 2) {
        const detalle = await groqRes.text().catch(() => "");
        if (detalle.includes("tool_use_failed")) {
          console.error("Llamada a herramienta inválida; se reintenta sin herramienta.");
          ronda = 1;
          continue;
        }
        console.error("Error del servicio de IA:", 400, detalle.slice(0, 500));
        return res.status(502).json({ error: "El servicio de IA respondió con error (400)." });
      }
      if (!groqRes.ok) {
        const detalle = await groqRes.text().catch(() => "");
        console.error("Error del servicio de IA:", groqRes.status, detalle.slice(0, 500));
        return res
          .status(502)
          .json({ error: `El servicio de IA respondió con error (${groqRes.status}).` });
      }

      const data = await groqRes.json();
      const msg = data?.choices?.[0]?.message || {};
      const llamadas = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];

      if (llamadas.length === 0) {
        const text = (msg.content || "").trim();
        if (!text) {
          return res.status(502).json({ error: "El servicio de IA no devolvió respuesta." });
        }
        return res.status(200).json({ text, herramientas });
      }

      // Ejecutar las herramientas pedidas y devolver sus resultados al modelo.
      messages.push({ role: "assistant", content: msg.content || "", tool_calls: llamadas });
      for (const llamada of llamadas) {
        let resultado;
        if (llamada.function?.name === "calcular_presupuesto") {
          let args = {};
          try { args = JSON.parse(llamada.function.arguments || "{}"); } catch { /* argumentos inválidos */ }
          resultado = calcularPresupuesto(args);
          herramientas.push("calcular_presupuesto");
        } else {
          resultado = { error: "Herramienta no disponible." };
        }
        messages.push({ role: "tool", tool_call_id: llamada.id, content: JSON.stringify(resultado) });
      }
    }
    return res.status(502).json({ error: "El servicio de IA no completó la respuesta." });
  } catch (err) {
    console.error("Fallo al llamar a Groq:", err);
    return res.status(502).json({ error: "No se pudo contactar al servicio de IA." });
  }
};
