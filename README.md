# Huarango 🌵 — Tu guía turística de Ica con IA

Huarango es un asistente de inteligencia artificial que ayuda a turistas a planear su visita a la región Ica, Perú: Huacachina, bodegas de pisco, Paracas, Islas Ballestas y Nazca. Proyecto de estudiantes de la Universidad Tecnológica del Perú (UTP), sede Ica, para el curso Introducción a las TIC.

**Pruébalo:** https://huarango-xi.vercel.app (no requiere iniciar sesión)

## Cómo funciona

- `index.html`: la página con el chat (HTML, CSS y JavaScript, sin frameworks).
- `api/chat.js`: función serverless de Vercel. Recibe la conversación, le agrega el prompt de sistema con la base de conocimiento turística y consulta el modelo **GPT-OSS 120B** a través de la API de **Groq** (gratuita).
- `lib/presupuesto.js`: herramienta **`calcular_presupuesto`**. Cuando el turista pide un presupuesto, el modelo la llama (*function calling*) y el servidor hace las sumas con la tabla de precios referenciales, en lugar de que el modelo calcule de memoria. La interfaz indica cuándo se usó la herramienta.

La clave de Groq **no está en el código**: se configura como variable de entorno `GROQ_API_KEY` en Vercel. Opcionalmente, `GROQ_MODEL` permite cambiar el modelo (por defecto `openai/gpt-oss-120b`). Si no hay clave de Groq, usa Vercel AI Gateway como respaldo.

## Publicar cambios

- Manualmente: `npx vercel --prod`.
- Con el repositorio conectado a Vercel, cada `git push` se publica solo.

> Los precios son referenciales (noviembre de 2026). Confírmalos siempre con cada operador.
