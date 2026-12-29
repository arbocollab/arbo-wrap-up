  // ---------- music and sounds ----------
  // The "Playful" score. Everything is made in code (Web Audio): no audio files and no library.
  // One tune plays on through every slide. Short sounds start with their animation, in tune with the music.
  // With "reduce motion" on, the wrap-up stays silent.
  // stage: the element that holds the slide. visible(): true while the member can see the wrap-up.
  function makeSound(stage, visible) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const VOLUME = 0.8, MUSIC = 0.4, EFFECTS = 0.75, KEY = 'tessr-wrapup-muted';
    let ctx = null, master, music, room, noise, fx = null, timer = 0, rest = 0;
    let take = null, scene = null, kind = '', played = {}, counters = new Map(), lastTick = 0, muted = false;
    try { muted = localStorage.getItem(KEY) === '1'; } catch (e) { /* storage can be blocked: start with sound on */ }
    const silent = () => !Ctx || matchMedia('(prefers-reduced-motion: reduce)').matches;

    function noiseBuffer(seconds, channels, shape) {
      const b = ctx.createBuffer(channels, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
      for (let c = 0; c < channels; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (shape ? shape(i / d.length) : 1);
      }
      return b;
    }
    function gain(value, to) { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; }
    function glide(param, value, seconds) { param.cancelScheduledValues(ctx.currentTime); param.setTargetAtTime(value, ctx.currentTime, seconds / 3); }
    function setUp() {
      ctx = new Ctx();
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -10; limit.ratio.value = 8; limit.attack.value = 0.002; limit.release.value = 0.15;
      limit.connect(ctx.destination);
      master = gain(muted ? 0 : VOLUME, limit);
      room = ctx.createConvolver(); // a hall
      room.buffer = noiseBuffer(1.8, 2, (p) => Math.pow(1 - p, 3.5));
      room.connect(gain(0.2, master));
      music = gain(MUSIC, master); music.connect(room);
      noise = noiseBuffer(2, 1);
      freshFx();
      timer = setInterval(play, 40);
    }
    // Each slide's short sounds have their own output, which fades when the slide is left. The music does not.
    function freshFx() {
      if (fx) { const old = fx; glide(old.gain, 0, 0.1); setTimeout(() => old.disconnect(), 400); }
      fx = gain(EFFECTS, master); fx.connect(room);
    }

    // ----- instruments (n = semitones above middle C, t = start, len in seconds) -----
    const hz = (n) => 261.63 * Math.pow(2, n / 12);
    function tone(from, to, t, len, vol, type, out) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, t);
      if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(out || fx);
      o.start(t); o.stop(t + len + 0.02);
    }
    function hiss(t, len, vol, filter, freq, q, out) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true;
      f.type = filter; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(f); f.connect(g); g.connect(out || fx);
      s.start(t, Math.random()); s.stop(t + len + 0.02);
    }
    function wood(n, t, vol, out) { // marimba
      const f = hz(n);
      tone(f, f, t, 0.55, vol, 'sine', out);
      tone(f * 4, f * 4, t, 0.13, vol * 0.28, 'sine', out);
      hiss(t, 0.025, vol * 0.35, 'bandpass', 1800, 1, out);
    }
    function bell(n, t, vol, len, out) {
      const f = hz(n);
      tone(f, f, t, len, vol, 'sine', out);
      tone(f * 2.76, f * 2.76, t, len * 0.45, vol * 0.3, 'sine', out);
    }
    function strings(n, t, len, vol, bright, attack, out) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), release = Math.min(0.35, len * 0.5);
      f.type = 'lowpass'; f.frequency.value = bright; f.Q.value = 0.4;
      [-6, 6].forEach((cents) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = cents;
        o.connect(f); o.start(t); o.stop(t + len + release + 0.05);
      });
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + attack);
      g.gain.setValueAtTime(vol, t + Math.max(attack, len));
      g.gain.linearRampToValueAtTime(0, t + Math.max(attack, len) + release);
      f.connect(g); g.connect(out);
    }
    function drum(t, vol) { tone(135, 46, t, 0.3, vol, 'sine'); hiss(t, 0.015, vol * 0.3, 'bandpass', 1200, 0.8); }

    // ----- the tune: eight bars of [chord, bass note] and a melody of [step in the bar, note]. A bar has 16 steps. -----
    const C = [0, 4, 7, 12], G = [-1, 2, 7, 11], A = [0, 4, 9, 12], F = [0, 5, 9, 12];
    const STEP = 60 / 100 / 4;
    const BARS = [[C, -12], [C, -12], [F, -19], [G, -17], [A, -15], [F, -19], [C, -12], [G, -17]];
    const THEME = [[[0, 12], [3, 14], [6, 16], [12, 19]], [[4, 16], [8, 12]], [[0, 17], [3, 19], [6, 21], [12, 24]], [[0, 23], [6, 19], [12, 14]],
      [[0, 16], [3, 19], [6, 24], [12, 21]], [[0, 21], [8, 17]], [[0, 16], [4, 19], [8, 24], [12, 28]], [[0, 26], [8, 19]]];

    // Sets the level of the music. Starts the tune when it is not playing.
    function mix(level, seconds) {
      if (take) { glide(take.out.gain, level, seconds); return; }
      take = { out: gain(level, music), start: ctx.currentTime + 0.05, step: 0 };
      play();
    }
    function stopMusic(seconds) {
      if (!take) return;
      const old = take; take = null;
      glide(old.out.gain, 0, seconds);
      setTimeout(() => old.out.disconnect(), seconds * 1000 + 1500);
    }
    // Writes the next 0.35 seconds of music, so a slow page does not make it stutter.
    function play() {
      if (!take || !ctx || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      while (take.start + take.step * STEP < now + 0.35) {
        const t = take.start + take.step * STEP;
        if (t >= now - 0.02) notes(take.out, take.step, Math.max(t, now));
        take.step++;
      }
    }
    function notes(o, step, t) {
      const b = Math.floor(step / 16) % 8, s = step % 16, [chord, bass] = BARS[b];
      if (s === 0) chord.forEach((n) => strings(n, t, STEP * 15, 0.02, 1200, 0.6, o));
      if (s % 2 === 0) wood(chord[[0, 2, 1, 2, 3, 2, 1, 2][s / 2]] + 12, t, s % 8 ? 0.06 : 0.09, o);
      if (s % 4 === 0) tone(hz(bass), hz(bass), t, 0.14, 0.15, 'triangle', o);
      THEME[b].forEach(([at, n]) => { if (at === s) { wood(n, t, 0.14, o); bell(n + 12, t, 0.035, 0.9, o); } });
    }
    // The chord at time t, so short sounds are in tune with the music.
    const chordAt = (t) => (take ? BARS[Math.max(0, Math.floor((t - take.start) / STEP / 16)) % 8][0] : C);

    // ----- the short sounds -----
    function appear(t) { chordAt(t).forEach((n, i) => { wood(n + 12, t + i * 0.05, 0.24); bell(n + 24, t + i * 0.05, 0.05, 0.9); }); drum(t, 0.3); }
    function confettiPop(t) {
      tone(320, 70, t, 0.12, 0.4, 'sine');
      hiss(t, 0.16, 0.4, 'bandpass', 1500, 0.6);
      for (let i = 0; i < 18; i++) hiss(t + 0.08 + Math.pow(i / 18, 1.4) * 0.9, 0.03, 0.09 * (1 - i / 22), 'bandpass', 3000 + Math.random() * 4000, 3);
    }
    function crown(t) { chordAt(t + 0.34).forEach((n, i) => bell(n + 24, t + 0.34 + i * 0.055, 0.08, 1)); }
    function typeReveal(t) { [24, 28, 31, 35, 38].forEach((n, i) => bell(n, t + i * 0.07, 0.12, 1.5)); }
    function ding(t) { bell(31, t, 0.3, 1.4); }
    // A number that counts up: one soft tick, while the value changes.
    function counting(el) {
      const value = Number(el.textContent.replace(/[^\d]/g, '')) || 0, now = ctx.currentTime;
      if (!counters.has(el)) { counters.set(el, value); return; }
      if (value === counters.get(el) || value === 0) return;
      counters.set(el, value);
      if (now - lastTick > 0.09) { lastTick = now; tone(hz(19), hz(19), now, 0.05, 0.14, 'triangle'); }
    }

    // ----- the scenes: [music level, seconds to reach it, [animation name, element, sound]...] -----
    const PODIUM = [0.9, 0.6, ['confetti', '.confetti i', confettiPop], ['crown', '.p1', crown]];
    const BARCHART = [0.9, 0.8, ['reveal', '.pop b', appear]];
    const SCORE = [0.9, 0.6, ['numin', '.score .n', appear]];
    const PLAIN = [0.9, 0.6];
    const SCENES = {
      cover: [0.7, 1], hero: [0.9, 0.6, ['reveal', '.htxt .n', appear]], points: BARCHART, month: BARCHART, scene: SCORE, projects: SCORE,
      people: PODIUM, receipts: PLAIN, entities: PLAIN, cycle: PLAIN,
      weekday: [0.8, 0.6, ['fadein', '.wday', appear], ['fadein', '.wpct', appear]],
      tip: [0.7, 0.6, ['ray', '.ray', ding]], persona: [1.2, 0.8, ['withname', '.teo', typeReveal]], card: [1.6, 1]
    };

    function leave() {
      scene = null; clearTimeout(rest);
      if (ctx) { stopMusic(0.4); freshFx(); }
    }
    // Called on every slide, and when the popup opens again. `k` is the slide.
    function enter(k) {
      kind = k;
      const next = kind === 'month' && stage.querySelector('.pods') ? PODIUM : SCENES[kind];
      if (!next || silent() || !visible()) { leave(); return; }
      // Browsers allow sound only after a click or a key press on the page. Without one, unlock() starts it.
      if (!ctx) { if (!navigator.userActivation || !navigator.userActivation.hasBeenActive) return; setUp(); }
      if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
      freshFx();
      played = {}; counters = new Map(); scene = next;
      glide(music.gain, MUSIC, 0.5);
      mix(scene[0], scene[1]);
      // Someone who stays on one slide for long gets quieter music.
      clearTimeout(rest);
      rest = setTimeout(() => glide(music.gain, MUSIC * 0.35, 4), 40000);
    }
    let closed = false;
    function unlock() {
      if (closed || silent() || !visible()) return;
      if (!ctx) setUp();
      if (ctx.state === 'suspended') ctx.resume();
      setTimeout(() => { if (ctx && !closed && !scene) enter(kind); }, 0);
    }
    function onHide() { if (ctx) { if (document.hidden) ctx.suspend(); else ctx.resume(); } }
    const ready = () => ctx && scene && ctx.state === 'running';

    stage.addEventListener('animationstart', (e) => {
      if (!ready()) return;
      scene.slice(2).forEach(([name, sel, sound], i) => {
        if (played[i] || name !== e.animationName || !e.target.matches(sel)) return;
        played[i] = true;
        sound(ctx.currentTime + 0.005);
      });
    });
    const counts = new MutationObserver((list) => {
      if (!ready()) return;
      list.forEach((r) => { if (r.target.nodeType === 1 && r.target.matches('.tile strong, .st b, .days .n, .days .f span, .htxt .run')) counting(r.target); });
    });

    const btn = h('button', { class: 'sound', type: 'button', 'aria-label': 'Mute sound', onclick: () => {
      muted = !muted;
      try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* the choice lasts for this visit only */ }
      if (ctx) glide(master.gain, muted ? 0 : VOLUME, 0.06);
      label();
    } });
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.3a8 8 0 0 1 0 11.4"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
    function label() { btn.setAttribute('aria-pressed', String(muted)); btn.title = muted ? 'Turn sound on' : 'Mute'; }
    label();

    const EVENTS = ['click', 'keydown', 'pointerup'];
    return {
      button: () => (silent() ? null : btn),
      enter(k) { closed = false; enter(k); },
      leave() { closed = true; leave(); },
      connect() {
        EVENTS.forEach((n) => window.addEventListener(n, unlock, true));
        document.addEventListener('visibilitychange', onHide);
        counts.observe(stage, { childList: true, subtree: true });
      },
      disconnect() {
        EVENTS.forEach((n) => window.removeEventListener(n, unlock, true));
        document.removeEventListener('visibilitychange', onHide);
        counts.disconnect();
        if (!ctx) return;
        leave();
        const old = ctx; ctx = null; fx = null; clearInterval(timer);
        setTimeout(() => old.close(), 600);
      }
    };
  }
