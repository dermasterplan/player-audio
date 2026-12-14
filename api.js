// api.js — el "enchufe" de proveedores.
// La app solo llama a summarize() y a createVoice(). Para cambiar de servicio
// (Worker, Azure, Google, OpenAI) se toca este archivo y nada más.

export const config = {
  // Cuando tengas el Cloudflare Worker, pegá acá su URL (ej: 'https://resumime.tu-usuario.workers.dev').
  // Con workerUrl vacío, el resumen va directo a la API de Claude con la clave de Ajustes.
  workerUrl: '',
  model: 'claude-haiku-5-5',
};

const KEY_STORE = 'resumime.apikey';
const VOICE_STORE = 'resumime.voice';

export const getKey = () => { try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; } };
export const setKey = k => { try { k ? localStorage.setItem(KEY_STORE, k) : localStorage.removeItem(KEY_STORE); } catch {} };
export const needsKey = () => !config.workerUrl && !getKey();

const fail = (code, message) => Object.assign(new Error(message || code), { code });

/* ---------------- RESUMEN ---------------- */
export async function summarize(prompt, { signal } = {}) {
  let r;
  if (config.workerUrl) {
    r = await fetch(config.workerUrl.replace(/\/$/, '') + '/summarize', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    if (r.status === 429) throw fail('rate_limited');
    if (!r.ok) throw fail('server', 'Worker ' + r.status);
    return (await r.json()).text || '';
  }

  const key = getKey();
  if (!key) throw fail('no_key');
  r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 1200,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (r.status === 401 || r.status === 403) throw fail('bad_key');
  if (r.status === 429 || r.status === 529) throw fail('rate_limited');
  if (!r.ok) throw fail('server', 'API ' + r.status);
  const j = await r.json();
  return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
}

/* ---------------- VOZ (Web Speech API del navegador) ----------------
   Misma interfaz que usaba la versión de Claude:
   speak(lines,{rate}) · pause() · resume() · stop() · setRate(r) · onState(cb) · onLine(cb)
   Pausa = cortar y retomar la frase actual (pause() nativo falla en Android). */
export function createVoice() {
  const ss = window.speechSynthesis;
  if (!ss || !window.SpeechSynthesisUtterance) return null;

  let lines = [], idx = 0, rate = 1, state = 'idle', token = 0, voice = null;
  let stateCb = () => {}, lineCb = () => {};

  const spanish = () => ss.getVoices().filter(v => /^es/i.test(v.lang));
  function pickVoice() {
    const all = ss.getVoices();
    let pref = ''; try { pref = localStorage.getItem(VOICE_STORE) || ''; } catch {}
    return all.find(v => v.voiceURI === pref)
      || all.find(v => /es[-_]AR/i.test(v.lang))
      || all.find(v => /es[-_](US|MX|419)/i.test(v.lang))
      || all.find(v => /^es/i.test(v.lang)) || null;
  }
  const set = (s, reason) => { state = s; stateCb({ state: s, reason }); };

  function sayNext(t) {
    if (t !== token) return;
    if (idx >= lines.length) { set('idle', 'completed'); return; }
    const my = idx;
    const u = new SpeechSynthesisUtterance(lines[my].text);
    u.lang = voice ? voice.lang : 'es-AR';
    if (voice) u.voice = voice;
    u.rate = rate;
    u.onstart = () => { if (t === token) lineCb({ id: lines[my].id }); };
    u.onend = () => { if (t !== token) return; idx = my + 1; sayNext(t); };
    u.onerror = e => {
      if (t !== token || e.error === 'interrupted' || e.error === 'canceled') return;
      idx = my + 1; sayNext(t);
    };
    ss.speak(u);
  }

  // Chrome a veces deja de hablar en textos largos: este "pulso" lo mantiene vivo.
  setInterval(() => { if (state === 'speaking' && ss.speaking && !ss.paused) { ss.pause(); ss.resume(); } }, 10000);

  return {
    speak(ls, { rate: r } = {}) {
      const t = ++token; ss.cancel();
      lines = ls; idx = 0; if (r) rate = r;
      voice = pickVoice();
      set('speaking'); sayNext(t);
    },
    pause() { if (state !== 'speaking') return; token++; ss.cancel(); set('paused'); },
    resume() { if (state !== 'paused') return; const t = ++token; set('speaking'); sayNext(t); },
    stop() { if (state === 'idle') return; token++; ss.cancel(); set('idle', 'viewer_stopped'); },
    setRate(r) { rate = r; if (state === 'speaking') { const t = ++token; ss.cancel(); sayNext(t); } },
    onState(cb) { stateCb = cb; },
    onLine(cb) { lineCb = cb; },
    voices: spanish,
    onVoices(cb) { ss.addEventListener ? ss.addEventListener('voiceschanged', cb) : (ss.onvoiceschanged = cb); },
    test(text) { const t = ++token; ss.cancel(); lines = [{ text, id: '-1' }]; idx = 0; voice = pickVoice(); set('speaking'); sayNext(t); },
  };
}
export const saveVoice = uri => { try { localStorage.setItem(VOICE_STORE, uri); } catch {} };
export const savedVoice = () => { try { return localStorage.getItem(VOICE_STORE) || ''; } catch { return ''; } };
