// Detonation Ocean inference client (SPEC §8, §7.3, §10). Vultr Serverless Inference only, no base-URL override.

export const INFERENCE_URL = 'https://api.vultrinference.com/v1/chat/completions';

const TIMEOUT_MS = 30_000;
const MAX_RESPONSE_BYTES = 64 * 1024;
const DEFAULT_DAILY_CAP = 300;

export class InferenceError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

// `complete(messages, {model: 'code' | 'vision'})` resolves to the reply text or throws InferenceError
// (`disabled`, `cap-reached`, `request-failed`, `http-error`, `response-too-large`, `invalid-response`).
export function createInferenceClient({ env = process.env, fetchImpl = globalThis.fetch, now = () => new Date() } = {}) {
  const key = env.VULTR_INFERENCE_API_KEY;
  const enabled = env.DETONATION_INFERENCE_ENABLED === 'true' && typeof key === 'string' && key.length > 0;
  const cap = Number.parseInt(env.DAILY_INFERENCE_CALL_CAP ?? '', 10);
  const dailyCap = Number.isInteger(cap) && cap >= 0 ? cap : DEFAULT_DAILY_CAP;
  const models = { code: env.VULTR_INFERENCE_CODE_MODEL, vision: env.VULTR_INFERENCE_VISION_MODEL };
  let day = '';
  let used = 0;

  function today() {
    const current = now().toISOString().slice(0, 10);
    if (current !== day) { day = current; used = 0; }
    return current;
  }

  function available(kind = 'code') {
    today();
    return enabled && Boolean(models[kind]) && typeof fetchImpl === 'function' && used < dailyCap;
  }

  async function complete(messages, { model = 'code' } = {}) {
    if (!available(model)) throw new InferenceError(enabled && used >= dailyCap ? 'cap-reached' : 'disabled');
    used += 1;
    let response;
    try {
      response = await fetchImpl(INFERENCE_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: models[model], temperature: 0.2, messages }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new InferenceError('request-failed');
    }
    if (!response || response.status !== 200 || typeof response.arrayBuffer !== 'function') throw new InferenceError('http-error');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > MAX_RESPONSE_BYTES) throw new InferenceError('response-too-large');
    let content;
    try { content = JSON.parse(bytes.toString('utf8'))?.choices?.[0]?.message?.content; }
    catch { throw new InferenceError('invalid-response'); }
    if (typeof content !== 'string') throw new InferenceError('invalid-response');
    return content;
  }

  return { available, complete, get calls() { today(); return used; } };
}
