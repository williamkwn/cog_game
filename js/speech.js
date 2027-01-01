/* ==========================================================================
   廣東話語音讀題模組（Web Speech API zh-HK）
   支援 iPadOS Safari（Sin-ji / 粵語）及 Android Chrome（Google 粵語）
   ========================================================================== */
(function () {
  var synth = window.speechSynthesis || null;
  var selectedVoice = null;
  var voiceStatus = 'unknown'; // 'hk' | 'zh' | 'none'
  var speechRate = 0.9;
  var autoRead = false;

  function pickVoice() {
    if (!synth || typeof synth.getVoices !== 'function') {
      voiceStatus = 'none';
      return null;
    }
    var voices = synth.getVoices() || [];
    if (!voices.length) return null;

    // 1. 優先選擇香港粵語 (zh-HK / yue-HK / Cantonese / Sin-ji)
    var hk = voices.find(function (v) {
      var lang = (v.lang || '').toLowerCase();
      var name = (v.name || '').toLowerCase();
      return lang === 'zh-hk' || lang === 'yue-hk' || lang.indexOf('yue') === 0 ||
             name.indexOf('cantonese') !== -1 || name.indexOf('sin-ji') !== -1 ||
             name.indexOf('sinji') !== -1 || name.indexOf('粵語') !== -1 ||
             name.indexOf('香港') !== -1;
    });
    if (hk) {
      selectedVoice = hk;
      voiceStatus = 'hk';
      return hk;
    }

    // 2. 其次選擇繁體中文語音 (zh-TW / zh-Hant)
    var tw = voices.find(function (v) {
      var lang = (v.lang || '').toLowerCase();
      return lang === 'zh-tw' || lang.indexOf('zh-hant') === 0;
    });
    if (tw) {
      selectedVoice = tw;
      voiceStatus = 'zh';
      return tw;
    }

    // 3. 最後任何中文語音
    var anyZh = voices.find(function (v) {
      return (v.lang || '').toLowerCase().indexOf('zh') === 0;
    });
    if (anyZh) {
      selectedVoice = anyZh;
      voiceStatus = 'zh';
      return anyZh;
    }

    voiceStatus = 'none';
    return null;
  }

  if (synth) {
    pickVoice();
    if (typeof synth.onvoiceschanged !== 'undefined') {
      synth.onvoiceschanged = pickVoice;
    }
  }

  window.WardSpeech = {
    isSupported: function () {
      return !!synth && typeof window.SpeechSynthesisUtterance !== 'undefined';
    },
    getStatus: function () {
      if (!this.isSupported()) return 'none';
      if (!selectedVoice) pickVoice();
      return voiceStatus;
    },
    getVoiceName: function () {
      if (!selectedVoice) pickVoice();
      return selectedVoice ? selectedVoice.name + ' (' + selectedVoice.lang + ')' : '系統預設語音（建議於平板安裝粵語語音包）';
    },
    setRate: function (r) {
      speechRate = Math.max(0.55, Math.min(1.3, Number(r) || 0.9));
    },
    getRate: function () {
      return speechRate;
    },
    setAutoRead: function (val) {
      autoRead = !!val;
    },
    isAutoRead: function () {
      return autoRead;
    },
    stop: function () {
      if (synth) {
        try { synth.cancel(); } catch (e) {}
      }
    },
    speak: function (text, opts) {
      if (!this.isSupported() || !text) return false;
      opts = opts || {};
      this.stop();
      if (!selectedVoice) pickVoice();

      var utter = new SpeechSynthesisUtterance(String(text));
      utter.lang = selectedVoice ? selectedVoice.lang : 'zh-HK';
      if (selectedVoice) utter.voice = selectedVoice;
      utter.rate = opts.rate || speechRate;
      utter.pitch = 1.0;
      utter.volume = 1.0;

      if (opts.onStart) utter.onstart = opts.onStart;
      if (opts.onEnd) {
        utter.onend = opts.onEnd;
        utter.onerror = opts.onEnd;
      }

      try {
        synth.speak(utter);
        return true;
      } catch (e) {
        if (opts.onEnd) opts.onEnd();
        return false;
      }
    },
    speakAuto: function (text) {
      if (autoRead && text) {
        this.speak(text);
      }
    }
  };
})();
