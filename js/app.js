/* ==========================================================================
   病房長者訓練系統 — 主程式控制器（路由、字體縮放、語音設定、主選單）
   ========================================================================== */
(function () {
  var STORAGE_KEY = 'ward_training_device_prefs_v1';
  var FONT_LEVELS = [
    { scale: 1.0,  label: '標準' },
    { scale: 1.14, label: '大字' },
    { scale: 1.28, label: '特大' }
  ];

  var data = window.WARD_TRAINING_DATA;
  var prefs = loadPrefs();
  var currentRoute = 'home';
  var toastTimer = null;

  var elMain = document.getElementById('main-content');
  var elTopTitle = document.getElementById('topbar-title');
  var elBtnHome = document.getElementById('btn-home');
  var elBtnBack = document.getElementById('btn-back');
  var elBtnAutoRead = document.getElementById('btn-autoread');
  var elFontLabel = document.getElementById('font-size-label');
  var elModal = document.getElementById('settings-modal');
  var elLightbox = document.getElementById('lightbox-modal');
  var elLightboxImg = document.getElementById('lightbox-img');
  var elLightboxCap = document.getElementById('lightbox-caption');
  var elToast = document.getElementById('toast');

  function loadPrefs() {
    var base = (data && data.settings) ? data.settings : {};
    var def = {
      hospitalTitle: base.hospitalTitle || '九龍醫院職業治療部',
      wardLocation: base.wardLocation || '九龍醫院',
      fontIdx: 0,
      speechRate: base.defaultSpeechRate || 0.9,
      autoRead: !!base.autoRead,
      soundEffects: base.soundEffects !== false
    };
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        var parsed = JSON.parse(saved);
        for (var k in parsed) {
          if (Object.prototype.hasOwnProperty.call(parsed, k)) def[k] = parsed[k];
        }
      }
    } catch (e) {}
    return def;
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.remove('is-hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      elToast.classList.add('is-hidden');
    }, 2400);
  }

  function applyPrefs() {
    var fl = FONT_LEVELS[prefs.fontIdx] || FONT_LEVELS[0];
    document.documentElement.style.setProperty('--font-scale', String(fl.scale));
    elFontLabel.textContent = fl.label;

    window.WardSpeech.setRate(prefs.speechRate);
    window.WardSpeech.setAutoRead(prefs.autoRead);
    window.WardSound.setEnabled(prefs.soundEffects);

    elBtnAutoRead.classList.toggle('is-on', !!prefs.autoRead);
    elBtnAutoRead.setAttribute('aria-pressed', prefs.autoRead ? 'true' : 'false');
    elBtnAutoRead.querySelector('.tool-icon').textContent = prefs.autoRead ? '🔊' : '🔇';
    elBtnAutoRead.querySelector('.tool-text').textContent = prefs.autoRead ? '自動讀題：開' : '自動讀題：關';
    document.title = (prefs.hospitalTitle || '病房長者訓練系統') + ' — 病房訓練';
  }

  function openLightbox(src, caption) {
    elLightboxImg.src = src;
    elLightboxCap.textContent = caption || '';
    elLightbox.classList.remove('is-hidden');
  }

  function closeLightbox() {
    elLightbox.classList.add('is-hidden');
    elLightboxImg.src = '';
  }

  function renderHome() {
    window.WardModules.cleanup();
    elMain.classList.remove('is-fullbleed');
    elTopTitle.textContent = prefs.hospitalTitle || '九龍醫院職業治療部';
    elBtnHome.classList.add('is-hidden');
    elBtnBack.classList.add('is-hidden');

    var cards = [
      { id: 'ro',        theme: 'theme-ro',   icon: '🧭', title: '現實導向',       desc: '年齡、地點、年份、季節、今日日期、星期與時間練習' },
      { id: 'cognitive', theme: 'theme-cog',  icon: '🧠', title: '認知訓練',       desc: '命名（連動物叫聲）、港幣計算、成語填充及數字記憶' },
      { id: 'rem',       theme: 'theme-rem',  icon: '📻', title: '懷緬治療',       desc: '懷舊物品、懷舊玩具與香港小食相簿，附治療師引導提問' },
      { id: 'cog-game',  theme: 'theme-game', icon: '🎯', title: '反應力訓練活動', desc: '3D 立體認知與專注力遊戲（向日葵、小丑魚、星空火箭）' }
    ];

    elMain.innerHTML =
      '<section class="home-hero">' +
        '<div>' +
          '<h1>' + escapeText(prefs.hospitalTitle || '九龍醫院職業治療部') + '</h1>' +
          '<p>' + escapeText((data.settings && data.settings.appSubtitle) || '病房長者訓練系統') + ' — 請選擇訓練項目</p>' +
        '</div>' +
        '<div class="home-hero-badge">📍 ' + escapeText(prefs.wardLocation || '九龍醫院') + '</div>' +
      '</section>' +
      '<section class="menu-grid" aria-label="四大訓練主選單">' +
        cards.map(function (c) {
          return '<button type="button" class="module-card ' + c.theme + '" data-route="' + c.id + '">' +
            '<div class="module-card-icon">' + c.icon + '</div>' +
            '<div>' +
              '<h2 class="module-card-title">' + c.title + '</h2>' +
              '<p class="module-card-desc">' + c.desc + '</p>' +
            '</div>' +
          '</button>';
        }).join('') +
      '</section>';

    Array.prototype.forEach.call(elMain.querySelectorAll('[data-route]'), function (btn) {
      btn.addEventListener('click', function () {
        navigate(btn.getAttribute('data-route'));
      });
    });
  }

  function escapeText(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function navigate(route) {
    currentRoute = route;
    window.scrollTo(0, 0);

    if (route === 'home') {
      renderHome();
      return;
    }

    elMain.classList.toggle('is-fullbleed', route === 'cog-game');
    elBtnHome.classList.remove('is-hidden');
    var isCogSub = route.indexOf('cognitive-') === 0;
    elBtnBack.classList.toggle('is-hidden', !isCogSub);

    var titles = {
      'ro': '現實導向',
      'cognitive': '認知訓練',
      'cognitive-naming': '認知訓練 › 命名練習',
      'cognitive-calculation': '認知訓練 › 計算練習',
      'cognitive-language': '認知訓練 › 語言練習',
      'cognitive-memory': '認知訓練 › 記憶訓練',
      'rem': '懷緬治療',
      'cog-game': '反應力訓練活動（3D 認知遊戲）'
    };
    elTopTitle.textContent = titles[route] || prefs.hospitalTitle;

    if (route === 'ro') window.WardModules.renderRealityOrientation(elMain, data, prefs);
    else if (route === 'cognitive') window.WardModules.renderCognitiveHub(elMain, navigate);
    else if (route === 'cognitive-naming') window.WardModules.renderNaming(elMain, data);
    else if (route === 'cognitive-calculation') window.WardModules.renderCalculation(elMain, data);
    else if (route === 'cognitive-language') window.WardModules.renderLanguage(elMain, data);
    else if (route === 'cognitive-memory') window.WardModules.renderMemory(elMain, data);
    else if (route === 'rem') window.WardModules.renderReminiscence(elMain, data, openLightbox);
    else if (route === 'cog-game') window.WardModules.renderCogGame(elMain, data);
    else renderHome();
  }

  /* ---------- 頂部工具列與彈窗事件 ---------- */
  elBtnHome.addEventListener('click', function () { navigate('home'); });
  elBtnBack.addEventListener('click', function () {
    if (currentRoute.indexOf('cognitive-') === 0) navigate('cognitive');
    else navigate('home');
  });

  elBtnAutoRead.addEventListener('click', function () {
    prefs.autoRead = !prefs.autoRead;
    savePrefs();
    applyPrefs();
    showToast(prefs.autoRead ? '已開啟自動廣東話讀題' : '已關閉自動讀題');
    if (!prefs.autoRead) window.WardSpeech.stop();
  });

  document.getElementById('btn-font-dec').addEventListener('click', function () {
    if (prefs.fontIdx > 0) {
      prefs.fontIdx--;
      savePrefs();
      applyPrefs();
      showToast('字體已調整為：' + FONT_LEVELS[prefs.fontIdx].label);
    }
  });

  document.getElementById('btn-font-inc').addEventListener('click', function () {
    if (prefs.fontIdx < FONT_LEVELS.length - 1) {
      prefs.fontIdx++;
      savePrefs();
      applyPrefs();
      showToast('字體已調整為：' + FONT_LEVELS[prefs.fontIdx].label);
    }
  });

  function openSettings() {
    document.getElementById('set-hospital-title').value = prefs.hospitalTitle || '';
    document.getElementById('set-ward-location').value = prefs.wardLocation || '';
    document.getElementById('set-speech-rate').value = String(prefs.speechRate || 0.9);
    document.getElementById('set-sound-effects').checked = !!prefs.soundEffects;
    document.getElementById('voice-status-text').textContent = window.WardSpeech.getVoiceName();
    elModal.classList.remove('is-hidden');
  }

  function closeSettings() {
    elModal.classList.add('is-hidden');
  }

  document.getElementById('btn-settings').addEventListener('click', openSettings);
  document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
  elModal.addEventListener('click', function (e) {
    if (e.target === elModal) closeSettings();
  });

  document.getElementById('btn-test-voice').addEventListener('click', function () {
    var rate = Number(document.getElementById('set-speech-rate').value) || 0.9;
    var ok = window.WardSpeech.speak('早晨，歡迎使用病房長者訓練系統，我哋一齊做練習啦！', { rate: rate });
    if (!ok) showToast('此瀏覽器暫未支援語音朗讀功能');
  });

  document.getElementById('btn-save-settings').addEventListener('click', function () {
    var h = document.getElementById('set-hospital-title').value.trim();
    var w = document.getElementById('set-ward-location').value.trim();
    prefs.hospitalTitle = h || data.settings.hospitalTitle || '九龍醫院職業治療部';
    prefs.wardLocation = w || data.settings.wardLocation || '九龍醫院';
    prefs.speechRate = Number(document.getElementById('set-speech-rate').value) || 0.9;
    prefs.soundEffects = document.getElementById('set-sound-effects').checked;
    savePrefs();
    applyPrefs();
    closeSettings();
    showToast('已儲存病房與系統設定');
    navigate(currentRoute);
  });

  document.getElementById('btn-reset-settings').addEventListener('click', function () {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    prefs = loadPrefs();
    applyPrefs();
    closeSettings();
    showToast('已恢復系統預設設定');
    navigate(currentRoute);
  });

  document.getElementById('btn-close-lightbox').addEventListener('click', closeLightbox);
  elLightbox.addEventListener('click', function (e) {
    if (e.target === elLightbox) closeLightbox();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeSettings();
      closeLightbox();
    }
  });

  // 啟動應用程式
  applyPrefs();
  navigate('home');
})();
