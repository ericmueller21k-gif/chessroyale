const { chromium } = require("playwright");
const fs = require("fs");
const VOICES = process.argv.slice(2); // "voice" or "voice:pattern"
(async () => {
  const b = await chromium.launch();
  for (const voice of VOICES) {
    const p = await b.newPage();
    await p.goto("file://" + __dirname + "/aud.html");
    const r = await p.evaluate(async (spec) => {
      const [voice, pattern] = spec.split(":");
      const { play, unlockAudio, B } = window.__aud;
      unlockAudio();
      const ctx = window.__ctx;
      const out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
      const pulse = (duty) => { const n = 40, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty); return ctx.createPeriodicWave(re, im); };
      const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
      const osc = (type, f, t, len, wave) => { const o = ctx.createOscillator(); if (wave) o.setPeriodicWave(wave); else o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(t + len + 0.05); return o; };
      const V = {
        // NES-style thin pulse (12.5% duty): bright, buzzy, short.
        pulse: { base: 1046.5, note(t, f, l = 1) { const g = ctx.createGain(); env(g, t, 0.002, 0.11 * l, 0.09); const o = osc(null, f, t, 0.12, pulse(0.125)); o.connect(g).connect(out); } },
        // Piccolo-like: a pure, airy tone with a little vibrato and a soft start.
        piccolo: { base: 1046.5, note(t, f, l = 1) {
          const g = ctx.createGain(); env(g, t, 0.012, 0.3 * l, 0.16);
          const o = osc("sine", f, t, 0.2); const o2 = osc("sine", f * 2, t, 0.2); const g2 = ctx.createGain(); g2.gain.value = 0.12;
          const lfo = osc("sine", 9, t, 0.2); const lg = ctx.createGain(); lg.gain.value = f * 0.012; lfo.connect(lg); lg.connect(o.frequency);
          o.connect(g); o2.connect(g2).connect(g); g.connect(out); } },
        // Triangle with a quick upward blip into the note (an item box "bling").
        triangle: { base: 1046.5, note(t, f, l = 1) { const g = ctx.createGain(); env(g, t, 0.003, 0.38 * l, 0.13); const o = osc("triangle", f * 0.75, t, 0.16); o.frequency.exponentialRampToValueAtTime(f, t + 0.025); o.connect(g).connect(out); } },
        // Coin-style: a 25% pulse that jumps up a fourth halfway through.
        coin: { base: 987.77, note(t, f, l = 1) { const g = ctx.createGain(); env(g, t, 0.002, 0.09 * l, 0.12); const o = osc(null, f, t, 0.14, pulse(0.25)); o.frequency.setValueAtTime(f * 1.335, t + 0.04); o.connect(g).connect(out); } },

        // Piccolo, softer: a slower start, its overtone halved, a low-pass round the top, a gentler wobble.
        soft: { base: 1046.5, note(t, f, l = 1) {
          const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600; lp.Q.value = 0.5; lp.connect(out);
          const g = ctx.createGain(); env(g, t, 0.025, 0.3 * l, 0.2); g.connect(lp);
          const o = osc("sine", f, t, 0.26); const o2 = osc("sine", f * 2, t, 0.26); const g2 = ctx.createGain(); g2.gain.value = 0.05;
          const lfo = osc("sine", 6, t, 0.26); const lg = ctx.createGain(); lg.gain.value = f * 0.007; lfo.connect(lg); lg.connect(o.frequency);
          o.connect(g); o2.connect(g2).connect(g); } },
        // Piccolo, airy: the soft tone with a breath of noise round the note (a flute's air).
        airy: { base: 1046.5, note(t, f, l = 1) {
          const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3200; lp.connect(out);
          const g = ctx.createGain(); env(g, t, 0.02, 0.26 * l, 0.2); g.connect(lp);
          const o = osc("sine", f, t, 0.26);
          const lfo = osc("sine", 6, t, 0.26); const lg = ctx.createGain(); lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency);
          o.connect(g);
          const len = Math.ceil(0.25 * ctx.sampleRate), nb = ctx.createBuffer(1, len, ctx.sampleRate), d = nb.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
          const ns = ctx.createBufferSource(); ns.buffer = nb;
          const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f * 1.5; bp.Q.value = 2.5;
          const ng = ctx.createGain(); env(ng, t, 0.015, 0.22 * l, 0.12);
          ns.connect(bp).connect(ng).connect(lp); ns.start(t); ns.stop(t + 0.26); } },
        // Piccolo, muted: an octave lower (a flute or an ocarina), pure, a darker low-pass, a slow start.
        muted: { base: 523.25, note(t, f, l = 1, dec = 0.22) {
          const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1700; lp.Q.value = 0.4; lp.connect(out);
          const g = ctx.createGain(); env(g, t, Math.min(0.03, dec / 4), 0.36 * l, dec); g.connect(lp);
          const o = osc("sine", f, t, 0.28); const o2 = osc("triangle", f, t, 0.28); const g2 = ctx.createGain(); g2.gain.value = 0.25;
          const lfo = osc("sine", 5.5, t, 0.28); const lg = ctx.createGain(); lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency);
          o.connect(g); o2.connect(g2).connect(g); } },
      };
      const ev = [];
      const total = (Math.abs(0 - 720) + Math.abs(-180 - 1080)) / 90;
      const ease = (u) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;
      let last = 0, lastAt = -1;
      for (let ms = B.popMs; ms <= B.landAt; ms += 5) { const n = Math.floor(ease((ms - B.popMs) / B.tumbleMs) * total); if (n > last && ms - lastAt >= 45) { last = n; lastAt = ms; ev.push([ms, "reel"]); } }
      if (pattern) { ev.length = 0; const stepMs = Number((pattern.match(/\d+/) || [115])[0]); for (let ms = B.popMs; ms < B.landAt - 60; ms += stepMs) ev.push([ms, "loop"]); }
      ev.push([B.landAt, "select"]); ev.push([B.dropAt + B.fallMs, "alfilThump"]);
      const lead = 0.2, ARP = [1, 1.26, 1.5, 2];
      let step = 0;
      for (const [ms, name] of ev) {
        const t = lead + ms / 1000; window.__t = t;
        if (voice === "chip" || name === "alfilThump") { play(name, voice === "chip" ? "chip" : undefined); continue; }
        const v = V[voice];
        if (name === "loop") {
          const C = v.base, k = step++;
          // alt: two tones back and forth; loop: a four-note figure going round; shuffle: random notes of a pentatonic scale, never the same twice running.
          const PENTA = [1, 1.122, 1.26, 1.5, 1.682, 2];
          let f;
          if (pattern.startsWith("alt")) f = C * (k % 2 ? 1.5 : 2);
          else if (pattern === "loop") f = C * [1, 1.5, 1.26, 1.5][k % 4] * 1.5;
          else { let i; do { i = Math.floor(Math.random() * PENTA.length); } while (i === window.__lastI); window.__lastI = i; f = C * PENTA[i] * 1.5; }
          const stepS = Number((pattern.match(/\d+/) || [115])[0]) / 1000; v.note(t, f, 0.8, Math.min(0.1, stepS * 1.1));
          continue;
        }
        if (name === "reel") { const f = v.base * ARP[step++ % 4]; v.note(t, f); v.note(t + 0.035, f * 1.5, 0.45); }
        else for (let i = 0; i < 3; i++) v.note(t + i * 0.2, v.base * 1.5, 1.2);
      }
      const buf = await ctx.startRendering();
      const ch = [buf.getChannelData(0), buf.getChannelData(1)], n = buf.length;
      const dv = new DataView(new ArrayBuffer(44 + n * 4));
      const s = (o, t) => [...t].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
      s(0, "RIFF"); dv.setUint32(4, 36 + n * 4, true); s(8, "WAVEfmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
      dv.setUint32(24, 48000, true); dv.setUint32(28, 48000 * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); s(36, "data"); dv.setUint32(40, n * 4, true);
      let peak = 0;
      for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) { const v = Math.max(-1, Math.min(1, ch[c][i])); peak = Math.max(peak, Math.abs(v)); dv.setInt16(44 + (i * 2 + c) * 2, v * 32767, true); }
      let bin = ""; const u8 = new Uint8Array(dv.buffer); for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode(...u8.subarray(i, i + 8192));
      return { b64: btoa(bin), peak };
    }, voice);
    fs.writeFileSync(`${__dirname}/v-${voice.replace(":", "-")}.wav`, Buffer.from(r.b64, "base64"));
    console.log(voice, r.peak.toFixed(3));
  }
  await b.close();
})();
