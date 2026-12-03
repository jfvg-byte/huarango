// Herramienta "calcular_presupuesto" de Huarango.
// Hace las sumas en código (no el modelo) con la tabla de precios referenciales
// de la base de conocimiento (noviembre de 2026). No convierte monedas porque la
// base no tiene un tipo de cambio: los totales en dólares y en soles van por separado.

// Los límites (1 a 50 adultos, edades 0 a 16) se validan en código y no en el esquema:
// si el esquema los tuviera, Groq rechaza la llamada completa (error 400) en vez de
// dejar que la herramienta explique el límite al usuario.

// precio: { USD: [min, max] } o { PEN: [min, max] }; max = null significa "desde".
const CATALOGO = {
  tubulares_sandboard: {
    nombre: "Tour de tubulares + sandboard en Huacachina (unas 2 horas)",
    adulto: { USD: [20, 26] }, edadMinima: 7,
  },
  sandboard_profesional: {
    nombre: "Sandboard o sandski profesional con instructor (Huacachina)",
    adulto: { USD: [47, 58] }, edadMinima: 7,
  },
  tour_3_bodegas: {
    nombre: "Tour de 3 bodegas de pisco con degustación (Ica)",
    adulto: { USD: [20, null] },
  },
  islas_ballestas: {
    nombre: "Islas Ballestas: lancha (desde S/ 44) + entrada (S/ 11) + impuesto de muelle (S/ 5)",
    adulto: { PEN: [60, null] },
  },
  reserva_paracas: {
    nombre: "Entrada a la Reserva Nacional de Paracas",
    adulto: { PEN: [11, 11] }, nino: { PEN: [3, 3] }, gratisMenorDe: 5,
  },
  tour_ballestas_reserva: {
    nombre: "Tour Islas Ballestas + Reserva de Paracas con traslados",
    adulto: { USD: [35, null] },
  },
  sobrevuelo_nazca: {
    nombre: "Sobrevuelo de las Líneas de Nazca (35 min, desde Nazca)",
    adulto: { USD: [85, null] },
    extras: [{ nombre: "Boleto turístico (en efectivo)", PEN: 47 }, { nombre: "Tasa del aeródromo María Reiche (aprox., en efectivo)", PEN: 30 }],
  },
  tour_nazca_desde_ica: {
    nombre: "Tour de día completo a Nazca desde Ica",
    adulto: { USD: [183, null] },
  },
  acueductos_cantalloc: {
    nombre: "Entrada a los Acueductos de Cantalloc (Nazca)",
    adulto: { PEN: [10, 10] },
  },
};

const IDS = Object.keys(CATALOGO);

const DEFINICION = {
  type: "function",
  function: {
    name: "calcular_presupuesto",
    description:
      "Calcula el costo referencial total de un viaje en la región Ica con la tabla de precios de Huarango (noviembre de 2026). " +
      "Úsala siempre que el usuario pida un presupuesto, un total o sumar costos de varias actividades o personas. " +
      "Devuelve subtotales por actividad y totales separados en dólares (USD) y soles (PEN), ya redactados: copia literalmente los campos precio_por_persona, subtotal y total, sin convertir monedas y conservando la palabra «desde» (indica un precio mínimo). Si el resultado trae advertencias, menciónalas siempre al usuario. No incluye transporte, comidas ni alojamiento.",
    parameters: {
      type: "object",
      properties: {
        actividades: {
          type: "array",
          items: { type: "string", enum: IDS },
          description: "Actividades a incluir. " + IDS.map((id) => `${id}: ${CATALOGO[id].nombre}`).join("; "),
        },
        adultos: { type: "integer", description: "Número de adultos (17 años o más). El cálculo acepta de 1 a 50." },
        edades_ninos: {
          type: "array", items: { type: "integer" },
          description: "Edad de cada niño (0 a 16 años). Lista vacía si no viajan niños.",
        },
      },
      required: ["actividades", "adultos"],
    },
  },
};

function sumar(total, moneda, min, max, n) {
  const t = (total[moneda] ||= { min: 0, max: 0, desde: false });
  t.min += min * n;
  if (max === null || t.max === null) { t.max = null; t.desde = true; } else t.max += max * n;
}

function texto(sub) {
  const partes = [];
  const n = (x) => x.toLocaleString("es-PE");
  if (sub.USD) partes.push(sub.USD.max === null ? `desde US$ ${n(sub.USD.min)}` : sub.USD.min === sub.USD.max ? `US$ ${n(sub.USD.min)}` : `US$ ${n(sub.USD.min)} a ${n(sub.USD.max)}`);
  if (sub.PEN) partes.push(sub.PEN.max === null ? `desde S/ ${n(sub.PEN.min)}` : sub.PEN.min === sub.PEN.max ? `S/ ${n(sub.PEN.min)}` : `S/ ${n(sub.PEN.min)} a ${n(sub.PEN.max)}`);
  return partes.join(" + ");
}

function porPersona(act) {
  const [m] = Object.keys(act.adulto);
  let t = texto({ [m]: { min: act.adulto[m][0], max: act.adulto[m][1] } }) + " por adulto";
  if (act.nino) t += `; ${texto({ [m]: { min: act.nino[m][0], max: act.nino[m][1] } })} por niño de ${act.gratisMenorDe} a 16 años; gratis menores de ${act.gratisMenorDe}`;
  for (const ex of act.extras || []) t += `; además ${ex.nombre}: S/ ${ex.PEN} por persona (no es una conversión de moneda)`;
  return t;
}

function calcularPresupuesto(args) {
  const actividades = Array.isArray(args?.actividades) ? [...new Set(args.actividades)] : [];
  const adultos = Number.isInteger(args?.adultos) ? args.adultos : NaN;
  const ninos = Array.isArray(args?.edades_ninos) ? args.edades_ninos : [];

  const errores = [];
  if (actividades.length === 0) errores.push("Indica al menos una actividad.");
  const desconocidas = actividades.filter((a) => !CATALOGO[a]);
  if (desconocidas.length) errores.push(`Actividades no reconocidas: ${desconocidas.join(", ")}. Válidas: ${IDS.join(", ")}.`);
  if (!(adultos >= 1 && adultos <= 50)) errores.push("El número de adultos debe estar entre 1 y 50. Para grupos más grandes, recomienda cotizar directamente con una agencia (suelen ofrecer tarifas de grupo).");
  if (ninos.length > 20 || ninos.some((e) => !Number.isInteger(e) || e < 0 || e > 16)) errores.push("Las edades de los niños deben ser enteros entre 0 y 16 (máximo 20 niños).");
  if (errores.length) return { error: errores.join(" ") };

  const lineas = [];
  const total = {};
  const notas = new Set();
  const advertencias = new Set();

  for (const id of actividades) {
    const act = CATALOGO[id];
    const sub = {};
    const [moneda] = Object.keys(act.adulto);
    const [aMin, aMax] = act.adulto[moneda];
    let pagantes = adultos;
    let detalle = `${adultos} adulto(s)`;

    if (ninos.length) {
      if (act.nino) {
        const gratis = ninos.filter((e) => e < act.gratisMenorDe).length;
        const conTarifa = ninos.length - gratis;
        const [nMin, nMax] = act.nino[moneda];
        sumar(sub, moneda, nMin, nMax, conTarifa);
        detalle += `, ${conTarifa} niño(s) con tarifa de niño` + (gratis ? `, ${gratis} menor(es) de ${act.gratisMenorDe} años gratis` : "");
      } else {
        pagantes += ninos.length;
        detalle += `, ${ninos.length} niño(s) con tarifa de adulto`;
        notas.add(`La base no tiene tarifa de niño para "${act.nombre}"; se calculó con tarifa de adulto.`);
      }
      if (act.edadMinima && ninos.some((e) => e < act.edadMinima)) {
        const m = ninos.filter((e) => e < act.edadMinima);
        const menores = m.length > 1 ? m.slice(0, -1).join(", ") + " y " + m[m.length - 1] : String(m[0]);
        advertencias.add(`Edad mínima referencial para "${act.nombre}": ${act.edadMinima} años, con permiso de los padres. Los niños de ${menores} años no podrían participar (el subtotal los incluye); confírmalo con el operador.`);
      }
    }
    sumar(sub, moneda, aMin, aMax, pagantes);
    for (const ex of act.extras || []) {
      sumar(sub, "PEN", ex.PEN, ex.PEN, adultos + ninos.length);
      notas.add(`${act.nombre}: incluye: ${ex.nombre}, S/ ${ex.PEN} por persona.`);
    }
    for (const [m, v] of Object.entries(sub)) sumar(total, m, v.min, v.max, 1);
    lineas.push({ actividad: act.nombre, personas: detalle, precio_por_persona: porPersona(act), subtotal: texto(sub) });
  }

  notas.add("Precios referenciales de noviembre de 2026: confirmarlos con cada operador antes de pagar.");
  notas.add("Los montos en dólares y en soles se suman por separado; no se aplica tipo de cambio.");
  const resultado = { lineas, total: texto(total) };
  if (advertencias.size) resultado.advertencias = [...advertencias];
  return {
    ...resultado,
    no_incluye: "transporte entre ciudades, taxis, alojamiento y comidas",
    notas: [...notas],
  };
}

module.exports = { DEFINICION, calcularPresupuesto, CATALOGO };
