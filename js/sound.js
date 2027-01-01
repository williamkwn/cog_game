/* ==========================================================================
   音效模組（答對／再試溫和回饋音效 + 動物叫聲播放）
   使用 Web Audio API 合成清脆溫和音效，零額外依賴並完全支援離線
   ========================================================================== */
(function () {
  var audioCtx = null;
  var currentClip = null;
  var enabled = true;

  function ensureCtx() {
    if (!audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playTone(freq, startOffset, duration, gainPeak, type) {
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime + startOffset;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak || 0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  window.WardSound = {
    setEnabled: function (val) {
      enabled = !!val;
    },
    isEnabled: function () {
      return enabled;
    },
    playCorrect: function () {
      if (!enabled) return;
      playTone(523.25, 0.0, 0.18, 0.16, 'sine');    // C5
      playTone(659.25, 0.12, 0.28, 0.18, 'sine');   // E5
      playTone(783.99, 0.24, 0.36, 0.15, 'sine');   // G5
    },
    playTryAgain: function () {
      if (!enabled) return;
      playTone(310, 0.0, 0.18, 0.12, 'triangle');
      playTone(260, 0.15, 0.24, 0.10, 'triangle');
    },
    playReveal: function () {
      if (!enabled) return;
      playTone(587.33, 0.0, 0.18, 0.13, 'sine');    // D5
      playTone(880.0, 0.11, 0.26, 0.13, 'sine');    // A5
    },
    playClip: function (src, onStart, onEnd) {
      this.stopClip();
      if (!src) return;
      try {
        var audio = new Audio(src);
        currentClip = audio;
        if (onStart) onStart();
        audio.onended = function () {
          if (currentClip === audio) currentClip = null;
          if (onEnd) onEnd();
        };
        audio.onerror = function () {
          if (currentClip === audio) currentClip = null;
          if (onEnd) onEnd();
        };
        var p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(function () {
            if (onEnd) onEnd();
          });
        }
      } catch (e) {
        if (onEnd) onEnd();
      }
    },
    stopClip: function () {
      if (currentClip) {
        try {
          currentClip.pause();
          currentClip.currentTime = 0;
        } catch (e) {}
        currentClip = null;
      }
    }
  };
})();
