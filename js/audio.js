/* ==========================================================================
   BoothAudio - Lightweight Web Audio API Retro Photobooth Sound Effects
   ========================================================================== */

(function (global) {
  'use strict';

  var audioCtx = null;

  function getContext() {
    var AudioContextCtor = global.AudioContext || global.webkitAudioContext;
    if (!AudioContextCtor) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playBeep(isFinal) {
    try {
      var ctx = getContext();
      if (!ctx) return;

      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();

      osc.type = isFinal ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isFinal ? 987.77 : 659.25, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isFinal ? 0.22 : 0.14));

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + (isFinal ? 0.24 : 0.16));
    } catch (e) {
      // Ignore audio errors if blocked by browser policy
    }
  }

  function playShutter() {
    try {
      var ctx = getContext();
      if (!ctx) return;

      var now = ctx.currentTime;

      // Crisp mechanical click burst
      var bufferSize = Math.floor(ctx.sampleRate * 0.08);
      var noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      var output = noiseBuffer.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }

      var whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;

      var bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1800, now);
      bandpass.Q.setValueAtTime(0.9, now);

      var noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.32, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      whiteNoise.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      whiteNoise.start(now);

      // Subtle retro pop confirmation tone
      var osc = ctx.createOscillator();
      var oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);

      oscGain.gain.setValueAtTime(0.14, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch (e) {
      // Ignore audio errors
    }
  }

  function playSuccess() {
    try {
      var ctx = getContext();
      if (!ctx) return;

      var notes = [523.25, 659.25, 783.99, 1046.5];
      var now = ctx.currentTime;

      notes.forEach(function (freq, idx) {
        var start = now + idx * 0.085;
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.15, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + 0.26);
      });
    } catch (e) {
      // Ignore audio errors
    }
  }

  global.BoothAudio = {
    playBeep: playBeep,
    playShutter: playShutter,
    playSuccess: playSuccess
  };
})(window);
