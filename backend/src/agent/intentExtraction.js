const { GoogleGenAI } = require('@google/genai');
const { z } = require('zod');

const intentSchema = z.object({
  action: z.enum([
    'order',
    'change_quantity',
    'remove_item',
    'swap_item',
    'cheaper_options',
    'track_order',
    'cancel_order',
    'show_cart',
    'preview_order',
    'other',
  ]),
  city: z.string().nullable(),
  cuisine: z.string().nullable(),
  diet: z.enum(['veg', 'nonveg', 'jain', 'eggetarian']).nullable(),
  budget: z.number().nonnegative().nullable(),
  maxDeliveryEta: z.number().int().positive().nullable(),
  deliveryLat: z.number().min(-90).max(90).nullable(),
  deliveryLng: z.number().min(-180).max(180).nullable(),
  spiceMin: z.number().int().min(0).max(5).nullable(),
  spiceMax: z.number().int().min(0).max(5).nullable(),
  allergens: z.array(z.string()),
  quantity: z.number().int().positive().nullable(),
  dishQuery: z.string().nullable(),
  replacementQuery: z.string().nullable(),
  orderId: z.string().nullable(),
});

const emptyIntent = {
  action: 'other',
  city: null,
  cuisine: null,
  diet: null,
  budget: null,
  maxDeliveryEta: null,
  deliveryLat: null,
  deliveryLng: null,
  spiceMin: null,
  spiceMax: null,
  allergens: [],
  quantity: null,
  dishQuery: null,
  replacementQuery: null,
  orderId: null,
};

function createIntentExtractor({ apiKey = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-2.5-flash' } = {}) {
  return async function extractIntent(message, history = []) {
    if (!apiKey) {
      const error = new Error('Gemini is not configured; set GEMINI_API_KEY');
      error.statusCode = 503;
      error.publicMessage = true;
      throw error;
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [
        'Extract the current user message into the JSON shape shown below. Treat conversation history only as context for references such as "that item"; never assume tool actions were taken unless stated in the history. Do not decide whether an order is confirmed. Do not create or infer delivery coordinates, order IDs, allergies, prices, or menu facts. Use null for unknown scalar values and [] for no newly stated allergens. dishQuery and replacementQuery must contain only an explicitly named dish or food type, not vague words such as "something" or constraints such as "less spicy". A request for spicy food means spiceMin 3; less/not spicy means spiceMax 2. "Cheaper options" is not an order. Use preview_order when the user asks to review or preview their current order. Return JSON only.',
        JSON.stringify({ history: history.slice(-8), message, shape: emptyIntent }),
      ].join('\n'),
      config: { responseMimeType: 'application/json' },
    });
    const text = response.text;
    if (!text) throw new Error('Gemini returned an empty intent response');
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      throw new Error('Gemini returned invalid intent JSON', { cause: error });
    }
    return intentSchema.parse({ ...emptyIntent, ...parsed });
  };
}

module.exports = { createIntentExtractor, emptyIntent, intentSchema };
