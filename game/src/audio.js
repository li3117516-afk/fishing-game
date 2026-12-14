// audio.js — every sound in 晚潮渔灯 is synthesized with WebAudio:
// cast whoosh, splashes, nibble blips, reel clicks, catch jingles and a
// quiet water-and-crickets ambience. No audio files, no network.
'use strict';

const Sound = (() => {
  let ctx = null, master = null, muted = false, ambientStarted = false;

  function ensure(){
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }
  function tone(freq, dur, type, vol, slideTo, delay){
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.15, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol, filterFreq, delay, slideTo){
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = 0.9;
    filt.frequency.setValueAtTime(filterFreq || 900, t0);
    if (slideTo) filt.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t0);
  }

  return {
    unlock(){ ensure(); },
    setMuted(m){ muted = m; if (master) master.gain.value = m ? 0 : 0.9; },
    isMuted(){ return muted; },
    cast(){ noise(0.32, 0.16, 1600, 0, 500); },
    splash(big){ noise(big ? 0.5 : 0.3, big ? 0.34 : 0.2, big ? 700 : 1100, 0, 320);
                 tone(big ? 220 : 330, 0.18, 'sine', 0.08, 90); },
    nibble(){ tone(880, 0.07, 'sine', 0.07, 660); },
    bite(){ tone(1320, 0.12, 'triangle', 0.16, 1760); tone(1760, 0.2, 'triangle', 0.14, 0, 0.09); },
    hook(){ noise(0.18, 0.22, 2400, 0, 900); tone(520, 0.14, 'triangle', 0.14, 880); },
    reelClick(){ tone(2100 + Math.random() * 500, 0.03, 'square', 0.025); },
    strain(){ tone(140, 0.22, 'sawtooth', 0.05, 110); },
    snap(){ noise(0.16, 0.3, 3200, 0, 700); tone(900, 0.3, 'triangle', 0.12, 240); },
    escape(){ noise(0.4, 0.2, 800, 0, 300); tone(440, 0.35, 'sine', 0.1, 220); },
    coin(){ tone(1568, 0.09, 'square', 0.06); tone(2093, 0.16, 'square', 0.06, 0, 0.07); },
    ui(){ tone(740, 0.06, 'triangle', 0.07, 990); },
    buy(){ tone(1046, 0.1, 'triangle', 0.12); tone(1568, 0.14, 'triangle', 0.12, 0, 0.08);
           tone(2093, 0.22, 'triangle', 0.1, 0, 0.16); },
    quest(){ [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, 0, i * 0.1)); },
    catchJingle(rarity){
      const base = [523, 659, 784, 1046];
      base.forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, 0, i * 0.11));
      if (rarity >= 4) [1318, 1568, 2093].forEach((f, i) => tone(f, 0.4, 'sine', 0.12, 0, 0.45 + i * 0.13));
      if (rarity >= 5) tone(2637, 0.7, 'sine', 0.1, 0, 0.9);
    },
    startAmbience(){
      if (ambientStarted || !ensure()) return;
      ambientStarted = true;
      // slow water: filtered noise breathing in and out
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++){
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 520;
      const g = ctx.createGain(); g.gain.value = 0.05;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain); lfoGain.connect(g.gain);
      src.connect(filt); filt.connect(g); g.connect(master);
      src.start(); lfo.start();
      // crickets: sparse high chirps
      const chirp = () => {
        if (!muted) for (let i = 0; i < 3; i++) tone(4300, 0.05, 'sine', 0.012, 0, i * 0.09);
        setTimeout(chirp, 1400 + Math.random() * 2600);
      };
      setTimeout(chirp, 900);
    },
  };
})();
