/* ==========================================================================
   四大病房訓練模組互動邏輯（純繁體中文）
   1. 現實導向  2. 認知訓練（命名/計算/語言/記憶）
   3. 懷緬治療  4. 反應力訓練活動（3D 認知遊戲）
   ========================================================================== */
(function () {
  var ZODIAC = ['猴', '雞', '狗', '豬', '鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊'];
  var WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var WEEKDAYS_ORDER = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
  var SEASONS = ['春季', '夏季', '秋季', '冬季'];
  var DAY_PERIODS = ['上午', '下午', '晚上'];

  var activeCleanup = null;

  function setCleanup(fn) {
    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (e) {}
    }
    activeCleanup = fn || null;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getHongKongSeason(month1to12) {
    if (month1to12 >= 3 && month1to12 <= 5) return '春季';
    if (month1to12 >= 6 && month1to12 <= 8) return '夏季';
    if (month1to12 >= 9 && month1to12 <= 11) return '秋季';
    return '冬季';
  }

  function getDayPeriod(hour) {
    if (hour >= 5 && hour < 12) return '上午';
    if (hour >= 12 && hour < 18) return '下午';
    return '晚上';
  }

  function formatLiveClock(d) {
    var h = d.getHours();
    var m = d.getMinutes();
    var period = getDayPeriod(h);
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    var mm = m < 10 ? '0' + m : String(m);
    return period + ' ' + h12 + ' 時 ' + mm + ' 分';
  }

  function speakBtnHtml(text, label) {
    return '<button type="button" class="btn btn-speak js-speak" data-speak="' +
      escapeHtml(text) + '">🔊 ' + escapeHtml(label || '朗讀題目') + '</button>';
  }

  function bindSpeakButtons(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.js-speak'), function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var txt = btn.getAttribute('data-speak');
        if (txt) window.WardSpeech.speak(txt);
      });
    });
  }

  /* ========================================================================
     模組 1：現實導向
     ======================================================================== */
  function renderRealityOrientation(container, data, prefs) {
    var items = data.realityOrientation || [];
    var idx = 0;

    function showSlide(newIdx) {
      window.WardSpeech.stop();
      window.WardSound.stopClip();
      idx = Math.max(0, Math.min(items.length - 1, newIdx));
      var item = items[idx];
      var revealed = false;
      var now = new Date();
      var currentYear = now.getFullYear();
      var zodiac = ZODIAC[currentYear % 12];
      var currentSeason = getHongKongSeason(now.getMonth() + 1);
      var currentWeekday = WEEKDAYS[now.getDay()];
      var currentPeriod = getDayPeriod(now.getHours());
      var currentDateStr = (now.getMonth() + 1) + ' 月 ' + now.getDate() + ' 日';
      var currentClockStr = formatLiveClock(now);
      var wardName = prefs.wardLocation || data.settings.wardLocation || '九龍醫院';

      var answerTitle = '';
      var answerSub = '';
      var interactiveChoices = null;
      var correctChoice = null;

      if (item.type === 'location') {
        answerTitle = wardName;
        answerSub = data.settings.wardLocationDetail || '';
      } else if (item.type === 'year') {
        answerTitle = currentYear + ' 年（' + zodiac + '年）';
        answerSub = '現時為公元 ' + currentYear + ' 年';
      } else if (item.type === 'season') {
        answerTitle = currentSeason;
        answerSub = '現為 ' + (now.getMonth() + 1) + ' 月，屬於香港的' + currentSeason;
        interactiveChoices = SEASONS;
        correctChoice = currentSeason;
      } else if (item.type === 'date') {
        answerTitle = currentDateStr;
        answerSub = currentYear + ' 年 ' + currentDateStr + '（' + currentWeekday + '）';
      } else if (item.type === 'weekday') {
        answerTitle = currentWeekday;
        answerSub = '今日係 ' + currentDateStr + ' ' + currentWeekday;
        interactiveChoices = WEEKDAYS_ORDER;
        correctChoice = currentWeekday;
      } else if (item.type === 'time') {
        answerTitle = currentClockStr;
        answerSub = '現在屬於「' + currentPeriod + '」時段';
        interactiveChoices = DAY_PERIODS;
        correctChoice = currentPeriod;
      }

      var hasRevealable = item.type !== 'open';
      var dotsHtml = items.map(function (_, i) {
        return '<button type="button" class="dot-btn' + (i === idx ? ' is-active' : '') + '" data-dot="' + i + '">' + (i + 1) + '</button>';
      }).join('');

      var html =
        '<div class="panel">' +
          '<div class="section-header">' +
            '<h2 class="section-title">🧭 現實導向（第 ' + (idx + 1) + ' / ' + items.length + ' 題）</h2>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
              speakBtnHtml(item.question, '朗讀題目') +
              (hasRevealable ? '<button type="button" id="ro-btn-reveal" class="btn btn-primary">👁️ 顯示今日參考答案</button>' : '') +
            '</div>' +
          '</div>' +
          '<div class="ro-stage">' +
            '<div class="ro-question-row">' +
              '<h3 class="ro-question">' + escapeHtml(item.question) + '</h3>' +
            '</div>' +
            (item.image ? '<div class="ro-photo-box"><img src="' + escapeHtml(item.image) + '" alt="配圖"></div>' : '') +
            (interactiveChoices
              ? '<div class="ro-choices" id="ro-choices">' +
                  interactiveChoices.map(function (c) {
                    return '<button type="button" class="choice-btn" data-choice="' + escapeHtml(c) + '">' + escapeHtml(c) + '</button>';
                  }).join('') +
                '</div>'
              : '') +
            '<div id="ro-feedback"></div>' +
            '<div id="ro-answer-area" class="is-hidden" style="width:100%;display:flex;flex-direction:column;align-items:center;gap:14px;">' +
              '<div class="answer-banner">' +
                '<div>' + escapeHtml(answerTitle) + '</div>' +
                (answerSub ? '<div class="answer-sub">' + escapeHtml(answerSub) + '</div>' : '') +
              '</div>' +
              (item.revealImage
                ? '<div class="ro-photo-box">' +
                    '<img src="' + escapeHtml(item.revealImage) + '" alt="醫院外觀">' +
                  '</div>'
                : '') +
            '</div>' +
            (item.hint ? '<p class="ro-hint">💡 治療師提示：' + escapeHtml(item.hint) + '</p>' : '') +
          '</div>' +
          '<div class="nav-footer">' +
            '<button type="button" id="ro-prev" class="btn btn-soft btn-lg"' + (idx === 0 ? ' disabled' : '') + '>← 上一題</button>' +
            '<div class="progress-dots">' + dotsHtml + '</div>' +
            '<button type="button" id="ro-next" class="btn btn-primary btn-lg"' + (idx === items.length - 1 ? ' disabled' : '') + '>下一題 →</button>' +
          '</div>' +
        '</div>';

      container.innerHTML = html;
      bindSpeakButtons(container);

      function revealAnswer() {
        var area = container.querySelector('#ro-answer-area');
        if (!area) return;
        revealed = !revealed;
        area.classList.toggle('is-hidden', !revealed);
        var btn = container.querySelector('#ro-btn-reveal');
        if (btn) btn.textContent = revealed ? '🙈 隱藏答案' : '👁️ 顯示今日參考答案';
        if (revealed) {
          window.WardSound.playReveal();
          if (correctChoice) {
            Array.prototype.forEach.call(container.querySelectorAll('.choice-btn'), function (b) {
              if (b.getAttribute('data-choice') === correctChoice) b.classList.add('is-correct');
            });
          }
        }
      }

      var revealBtn = container.querySelector('#ro-btn-reveal');
      if (revealBtn) revealBtn.addEventListener('click', revealAnswer);

      Array.prototype.forEach.call(container.querySelectorAll('.choice-btn'), function (b) {
        b.addEventListener('click', function () {
          var val = b.getAttribute('data-choice');
          var fb = container.querySelector('#ro-feedback');
          if (val === correctChoice) {
            b.classList.add('is-correct');
            window.WardSound.playCorrect();
            fb.innerHTML = '<span class="feedback-pill is-good">✓ 答啱喇！做得好好！</span>';
            if (!revealed) revealAnswer();
          } else {
            b.classList.add('is-wrong');
            window.WardSound.playTryAgain();
            fb.innerHTML = '<span class="feedback-pill is-retry">唔緊要，可以再諗一諗、再試一次</span>';
          }
        });
      });

      container.querySelector('#ro-prev').addEventListener('click', function () { showSlide(idx - 1); });
      container.querySelector('#ro-next').addEventListener('click', function () { showSlide(idx + 1); });
      Array.prototype.forEach.call(container.querySelectorAll('[data-dot]'), function (d) {
        d.addEventListener('click', function () { showSlide(Number(d.getAttribute('data-dot'))); });
      });

      window.WardSpeech.speakAuto(item.question);
    }

    setCleanup(function () {
      window.WardSpeech.stop();
      window.WardSound.stopClip();
    });
    showSlide(0);
  }

  /* ========================================================================
     模組 2：認知訓練（子選單 ＋ 四大子模組）
     ======================================================================== */
  function renderCognitiveHub(container, navigate) {
    setCleanup(null);
    container.innerHTML =
      '<div class="panel">' +
        '<div class="section-header">' +
          '<h2 class="section-title">🧠 認知訓練：請選擇練習項目</h2>' +
        '</div>' +
        '<div class="sub-grid">' +
          '<button type="button" class="sub-card" data-sub="naming">' +
            '<div class="sub-card-emoji">🦁</div>' +
            '<div><h3>命名練習</h3><p>動物（連叫聲）、交通工具、香港地標圖片辨識，共 15 題。</p></div>' +
          '</button>' +
          '<button type="button" class="sub-card" data-sub="calculation">' +
            '<div class="sub-card-emoji">💰</div>' +
            '<div><h3>計算練習</h3><p>真實港幣硬幣與紙幣加減，支援原版 10 題及無限隨機出題。</p></div>' +
          '</button>' +
          '<button type="button" class="sub-card" data-sub="language">' +
            '<div class="sub-card-emoji">✍️</div>' +
            '<div><h3>語言練習（成語填充）</h3><p>經典四字成語填充與解說，逐個點擊揭曉並支援廣東話朗讀。</p></div>' +
          '</button>' +
          '<button type="button" class="sub-card" data-sub="memory">' +
            '<div class="sub-card-emoji">🔢</div>' +
            '<div><h3>記憶訓練（數字廣度）</h3><p>3 至 8 位數字記憶，支援原版關卡、隨機數字及自動倒數隱藏。</p></div>' +
          '</button>' +
        '</div>' +
      '</div>';

    Array.prototype.forEach.call(container.querySelectorAll('[data-sub]'), function (card) {
      card.addEventListener('click', function () {
        navigate('cognitive-' + card.getAttribute('data-sub'));
      });
    });
  }

  /* ---------- 2A. 命名練習 ---------- */
  function renderNaming(container, data) {
    var cats = (data.naming && data.naming.categories) || [];
    var catIdx = 0;
    var itemIdx = 0;

    function render() {
      window.WardSpeech.stop();
      window.WardSound.stopClip();
      var cat = cats[catIdx];
      if (!cat) return;
      var items = cat.items || [];
      itemIdx = Math.max(0, Math.min(items.length - 1, itemIdx));
      var item = items[itemIdx];
      var speakAll = cat.prompt + ' 選項有：' + item.options.join('、');

      var catTabs = cats.map(function (c, i) {
        return '<button type="button" class="tab-btn' + (i === catIdx ? ' is-active' : '') + '" data-cat="' + i + '">' +
          escapeHtml(c.title) + '（' + c.items.length + '）</button>';
      }).join('');

      var dots = items.map(function (_, i) {
        return '<button type="button" class="dot-btn' + (i === itemIdx ? ' is-active' : '') + '" data-dot="' + i + '">' + (i + 1) + '</button>';
      }).join('');

      container.innerHTML =
        '<div class="panel">' +
          '<div class="section-header">' +
            '<div class="tab-bar">' + catTabs + '</div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
              speakBtnHtml(speakAll, '朗讀題目及選項') +
              '<button type="button" id="nam-reveal" class="btn btn-primary">👁️ 顯示答案</button>' +
            '</div>' +
          '</div>' +
          '<div class="naming-layout">' +
            '<div class="naming-media-box">' +
              '<div class="naming-photo-frame">' +
                '<img src="' + escapeHtml(item.image) + '" alt="命名題目圖片">' +
              '</div>' +
              (item.audio
                ? '<button type="button" id="nam-play-audio" class="btn btn-sound-big">🔊 播放動物叫聲</button>'
                : '') +
            '</div>' +
            '<div class="naming-options-col">' +
              '<div style="font-size:1.22rem;font-weight:800;color:var(--ink-secondary);margin-bottom:4px;">' + escapeHtml(cat.prompt) + '</div>' +
              item.options.map(function (opt) {
                return '<button type="button" class="naming-option" data-opt="' + escapeHtml(opt) + '">' +
                  '<span>' + escapeHtml(opt) + '</span><span class="opt-mark"></span></button>';
              }).join('') +
              '<div id="nam-feedback" style="margin-top:6px;"></div>' +
            '</div>' +
          '</div>' +
          '<div class="nav-footer">' +
            '<button type="button" id="nam-prev" class="btn btn-soft btn-lg"' + (itemIdx === 0 ? ' disabled' : '') + '>← 上一題</button>' +
            '<div class="progress-dots">' + dots + '</div>' +
            '<button type="button" id="nam-next" class="btn btn-primary btn-lg"' + (itemIdx === items.length - 1 ? ' disabled' : '') + '>下一題 →</button>' +
          '</div>' +
        '</div>';

      bindSpeakButtons(container);

      var audioBtn = container.querySelector('#nam-play-audio');
      if (audioBtn && item.audio) {
        audioBtn.addEventListener('click', function () {
          window.WardSpeech.stop();
          window.WardSound.playClip(
            item.audio,
            function () {
              audioBtn.classList.add('is-playing');
              audioBtn.textContent = '🔊 正在播放叫聲...';
            },
            function () {
              audioBtn.classList.remove('is-playing');
              audioBtn.textContent = '🔊 再播一次動物叫聲';
            }
          );
        });
      }

      function markCorrect() {
        Array.prototype.forEach.call(container.querySelectorAll('.naming-option'), function (b) {
          if (b.getAttribute('data-opt') === item.answer) {
            b.classList.add('is-correct');
            b.querySelector('.opt-mark').textContent = '✓ 正確答案';
          }
        });
      }

      Array.prototype.forEach.call(container.querySelectorAll('.naming-option'), function (b) {
        b.addEventListener('click', function () {
          var opt = b.getAttribute('data-opt');
          var fb = container.querySelector('#nam-feedback');
          if (opt === item.answer) {
            markCorrect();
            window.WardSound.playCorrect();
            fb.innerHTML = '<span class="feedback-pill is-good">✓ 答啱喇！係「' + escapeHtml(item.answer) + '」！</span>';
          } else {
            b.classList.add('is-wrong');
            b.querySelector('.opt-mark').textContent = '再試下';
            window.WardSound.playTryAgain();
            fb.innerHTML = '<span class="feedback-pill is-retry">再睇真啲，試多次呀！</span>';
          }
        });
      });

      container.querySelector('#nam-reveal').addEventListener('click', function () {
        markCorrect();
        window.WardSound.playReveal();
        container.querySelector('#nam-feedback').innerHTML =
          '<span class="feedback-pill is-good">正確答案：' + escapeHtml(item.answer) + '</span>';
      });

      Array.prototype.forEach.call(container.querySelectorAll('[data-cat]'), function (t) {
        t.addEventListener('click', function () {
          catIdx = Number(t.getAttribute('data-cat'));
          itemIdx = 0;
          render();
        });
      });
      Array.prototype.forEach.call(container.querySelectorAll('[data-dot]'), function (d) {
        d.addEventListener('click', function () {
          itemIdx = Number(d.getAttribute('data-dot'));
          render();
        });
      });
      container.querySelector('#nam-prev').addEventListener('click', function () { itemIdx--; render(); });
      container.querySelector('#nam-next').addEventListener('click', function () { itemIdx++; render(); });

      window.WardSpeech.speakAuto(cat.prompt);
    }

    setCleanup(function () {
      window.WardSpeech.stop();
      window.WardSound.stopClip();
    });
    render();
  }

  /* ---------- 2B. 計算練習（原版 10 題 ＋ 隨機港幣出題） ---------- */
  function renderCalculation(container, data) {
    var currencies = (data.calculation && data.calculation.currencies) || {};
    var presetQs = (data.calculation && data.calculation.questions) || [];
    var mode = 'preset'; // 'preset' | 'random'
    var qIdx = 0;
    var randomLevel = 'coins'; // 'coins' | 'notes' | 'mixed3'
    var currentRandomQ = null;

    function buildRandomQuestion(level) {
      var coinKeys = ['coin1', 'coin2', 'coin5', 'coin10'];
      var noteKeys = ['note10', 'note20', 'note50', 'note100'];
      var pool = level === 'coins' ? coinKeys : (level === 'notes' ? noteKeys : coinKeys.concat(noteKeys));
      var count = level === 'mixed3' ? 3 : 2;
      var chosen = [];
      var sum = 0;
      for (var i = 0; i < count; i++) {
        var key = pool[Math.floor(Math.random() * pool.length)];
        chosen.push(key);
        sum += currencies[key].value;
      }
      var step = (level === 'notes' || sum >= 30) ? 10 : (sum >= 10 ? 2 : 1);
      var deltas = [-step * 2, -step, step, step * 2, step * 3];
      var set = [sum];
      var tries = 0;
      while (set.length < 3 && tries < 30) {
        tries++;
        var d = deltas[Math.floor(Math.random() * deltas.length)];
        var cand = sum + d;
        if (cand > 0 && set.indexOf(cand) === -1) set.push(cand);
      }
      while (set.length < 3) set.push(sum + set.length * step);
      set.sort(function (a, b) { return a - b; });
      return { items: chosen, options: set, answer: sum };
    }

    function render() {
      window.WardSpeech.stop();
      var q = mode === 'preset' ? presetQs[qIdx] : (currentRandomQ || (currentRandomQ = buildRandomQuestion(randomLevel)));
      if (!q) return;

      var formulaParts = q.items.map(function (k) { return '$' + currencies[k].value; });
      var formulaStr = formulaParts.join(' + ') + ' = $' + q.answer;
      var moneyHtml = q.items.map(function (k, idx) {
        var cur = currencies[k];
        var cls = cur.type === 'coin' ? 'money-img-coin' : 'money-img-note';
        return (idx > 0 ? '<span class="calc-plus">+</span>' : '') +
          '<div class="money-item">' +
            '<img class="' + cls + '" src="' + escapeHtml(cur.image) + '" alt="' + escapeHtml(cur.label) + '">' +
          '</div>';
      }).join('');

      var levelBar = mode === 'random'
        ? '<div class="tab-bar" style="margin-bottom:14px;">' +
            '<button type="button" class="btn btn-chip' + (randomLevel === 'coins' ? ' is-active' : '') + '" data-lvl="coins">輔幣入門（$1–$10）</button>' +
            '<button type="button" class="btn btn-chip' + (randomLevel === 'notes' ? ' is-active' : '') + '" data-lvl="notes">紙幣進階（$10–$100）</button>' +
            '<button type="button" class="btn btn-chip' + (randomLevel === 'mixed3' ? ' is-active' : '') + '" data-lvl="mixed3">綜合三項相加</button>' +
          '</div>'
        : '';

      var footerHtml = mode === 'preset'
        ? '<div class="nav-footer">' +
            '<button type="button" id="calc-prev" class="btn btn-soft btn-lg"' + (qIdx === 0 ? ' disabled' : '') + '>← 上一題</button>' +
            '<div class="progress-dots">' +
              presetQs.map(function (_, i) {
                return '<button type="button" class="dot-btn' + (i === qIdx ? ' is-active' : '') + '" data-dot="' + i + '">' + (i + 1) + '</button>';
              }).join('') +
            '</div>' +
            '<button type="button" id="calc-next" class="btn btn-primary btn-lg"' + (qIdx === presetQs.length - 1 ? ' disabled' : '') + '>下一題 →</button>' +
          '</div>'
        : '<div class="nav-footer" style="justify-content:center;">' +
            '<button type="button" id="calc-new-rand" class="btn btn-primary btn-lg">🎲 產生下一條隨機題目</button>' +
          '</div>';

      container.innerHTML =
        '<div class="panel">' +
          '<div class="section-header">' +
            '<div class="tab-bar">' +
              '<button type="button" class="tab-btn' + (mode === 'preset' ? ' is-active' : '') + '" data-mode="preset">原版練習（' + presetQs.length + ' 題）</button>' +
              '<button type="button" class="tab-btn' + (mode === 'random' ? ' is-active' : '') + '" data-mode="random">🎲 隨機港幣出題</button>' +
            '</div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
              speakBtnHtml('請計算一下，圖片入面總共幾多錢？', '朗讀題目') +
              '<button type="button" id="calc-reveal" class="btn btn-primary">👁️ 顯示答案</button>' +
            '</div>' +
          '</div>' +
          levelBar +
          '<h3 style="text-align:center;font-size:1.9rem;margin:4px 0 16px;font-weight:900;">總共多少錢？</h3>' +
          '<div class="calc-equation-stage">' + moneyHtml + '</div>' +
          '<div class="calc-options-grid">' +
            q.options.map(function (v) {
              return '<button type="button" class="calc-option-btn" data-val="' + v + '">$' + v + '</button>';
            }).join('') +
          '</div>' +
          '<div id="calc-feedback" style="text-align:center;margin-top:16px;"></div>' +
          footerHtml +
        '</div>';

      bindSpeakButtons(container);

      function showAnswer() {
        Array.prototype.forEach.call(container.querySelectorAll('.calc-option-btn'), function (b) {
          if (Number(b.getAttribute('data-val')) === q.answer) b.classList.add('is-correct');
        });
        container.querySelector('#calc-feedback').innerHTML =
          '<span class="feedback-pill is-good">✓ 正確答案：$' + q.answer + ' 元（' + escapeHtml(formulaStr) + '）</span>';
      }

      Array.prototype.forEach.call(container.querySelectorAll('.calc-option-btn'), function (b) {
        b.addEventListener('click', function () {
          var v = Number(b.getAttribute('data-val'));
          if (v === q.answer) {
            window.WardSound.playCorrect();
            showAnswer();
          } else {
            b.classList.add('is-wrong');
            window.WardSound.playTryAgain();
            container.querySelector('#calc-feedback').innerHTML =
              '<span class="feedback-pill is-retry">唔緊要，慢慢加多次再試下！</span>';
          }
        });
      });

      container.querySelector('#calc-reveal').addEventListener('click', function () {
        window.WardSound.playReveal();
        showAnswer();
      });

      Array.prototype.forEach.call(container.querySelectorAll('[data-mode]'), function (t) {
        t.addEventListener('click', function () {
          mode = t.getAttribute('data-mode');
          if (mode === 'random') currentRandomQ = buildRandomQuestion(randomLevel);
          render();
        });
      });
      Array.prototype.forEach.call(container.querySelectorAll('[data-lvl]'), function (t) {
        t.addEventListener('click', function () {
          randomLevel = t.getAttribute('data-lvl');
          currentRandomQ = buildRandomQuestion(randomLevel);
          render();
        });
      });

      if (mode === 'preset') {
        container.querySelector('#calc-prev').addEventListener('click', function () { qIdx = Math.max(0, qIdx - 1); render(); });
        container.querySelector('#calc-next').addEventListener('click', function () { qIdx = Math.min(presetQs.length - 1, qIdx + 1); render(); });
        Array.prototype.forEach.call(container.querySelectorAll('[data-dot]'), function (d) {
          d.addEventListener('click', function () { qIdx = Number(d.getAttribute('data-dot')); render(); });
        });
      } else {
        container.querySelector('#calc-new-rand').addEventListener('click', function () {
          currentRandomQ = buildRandomQuestion(randomLevel);
          render();
        });
      }

      window.WardSpeech.speakAuto('總共幾多錢？');
    }

    setCleanup(function () { window.WardSpeech.stop(); });
    render();
  }

  /* ---------- 2C. 語言練習（成語填充） ---------- */
  function renderLanguage(container, data) {
    var sets = (data.language && data.language.sets) || [];
    var setIdx = 0;
    var revealedMap = {};

    function render() {
      window.WardSpeech.stop();
      var set = sets[setIdx];
      if (!set) return;

      var allRevealed = set.items.every(function (it) { return !!revealedMap[it.id]; });

      var tabs = sets.map(function (s, i) {
        return '<button type="button" class="tab-btn' + (i === setIdx ? ' is-active' : '') + '" data-set="' + i + '">' +
          escapeHtml(s.title) + '</button>';
      }).join('');

      var cardsHtml = set.items.map(function (it) {
        var isRev = !!revealedMap[it.id];
        var chars = Array.from(it.full || '');
        var promptRead = chars.map(function (ch, ci) { return ci === it.blankIndex ? '咩字' : ch; }).join('');
        var charsHtml = chars.map(function (ch, ci) {
          if (ci === it.blankIndex) {
            return isRev
              ? '<span class="idiom-char is-filled">' + escapeHtml(ch) + '</span>'
              : '<span class="idiom-char is-blank">？</span>';
          }
          return '<span class="idiom-char">' + escapeHtml(ch) + '</span>';
        }).join('');

        return '<div class="idiom-card' + (isRev ? ' is-revealed' : '') + '" data-id="' + escapeHtml(it.id) + '">' +
          '<div class="idiom-chars">' + charsHtml + '</div>' +
          '<p class="idiom-meaning">' +
            (isRev ? '意思：' + escapeHtml(it.meaning || '') : '點擊此卡片顯示正確填字與解說') +
          '</p>' +
          '<div class="idiom-card-actions">' +
            speakBtnHtml(isRev ? (it.full + '。意思係：' + (it.meaning || '')) : ('請填充成語：' + promptRead), isRev ? '朗讀成語及意思' : '朗讀題目') +
          '</div>' +
        '</div>';
      }).join('');

      container.innerHTML =
        '<div class="panel">' +
          '<div class="section-header">' +
            '<div class="tab-bar">' + tabs + '</div>' +
            '<button type="button" id="lang-toggle-all" class="btn btn-primary">' +
              (allRevealed ? '🙈 全部隱藏' : '👁️ 顯示全部答案') +
            '</button>' +
          '</div>' +
          '<div class="idiom-grid">' + cardsHtml + '</div>' +
        '</div>';

      bindSpeakButtons(container);

      Array.prototype.forEach.call(container.querySelectorAll('.idiom-card'), function (card) {
        card.addEventListener('click', function () {
          var id = card.getAttribute('data-id');
          revealedMap[id] = !revealedMap[id];
          if (revealedMap[id]) window.WardSound.playReveal();
          render();
        });
      });

      container.querySelector('#lang-toggle-all').addEventListener('click', function () {
        var target = !allRevealed;
        set.items.forEach(function (it) { revealedMap[it.id] = target; });
        if (target) window.WardSound.playReveal();
        render();
      });

      Array.prototype.forEach.call(container.querySelectorAll('[data-set]'), function (t) {
        t.addEventListener('click', function () {
          setIdx = Number(t.getAttribute('data-set'));
          render();
        });
      });
    }

    setCleanup(function () { window.WardSpeech.stop(); });
    render();
  }

  /* ---------- 2D. 記憶訓練（數字廣度） ---------- */
  function renderMemory(container, data) {
    var presets = (data.memory && data.memory.presetSequences) || [];
    var mode = 'preset'; // 'preset' | 'random'
    var idx = 0;
    var randLen = 4;
    var randDigits = generateDigits(4);
    var timerSec = 0; // 0 = 手動隱藏, 3 / 5 / 8 秒
    var hidden = false;
    var showTherapistPeek = false;
    var countdownInterval = null;

    function generateDigits(len) {
      var s = '';
      for (var i = 0; i < len; i++) {
        var d = Math.floor(Math.random() * 10);
        if (i > 0 && String(d) === s.charAt(i - 1)) d = (d + 3) % 10;
        s += String(d);
      }
      return s;
    }

    function clearTimer() {
      if (countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
      }
    }

    function getCurrentDigits() {
      return mode === 'preset' ? presets[idx].digits : randDigits;
    }

    function render() {
      clearTimer();
      window.WardSpeech.stop();
      var digits = getCurrentDigits();
      var spaced = digits.split('').join(' ');
      var reversed = digits.split('').reverse().join(' ');
      var titleText = mode === 'preset' ? presets[idx].label : ('隨機記憶練習（' + randLen + ' 位數字）');
      var speakDigits = digits.split('').join('，');

      var lenBar = mode === 'random'
        ? '<div class="tab-bar" style="margin-bottom:14px;">' +
            [3, 4, 5, 6, 7, 8].map(function (n) {
              return '<button type="button" class="btn btn-chip' + (randLen === n ? ' is-active' : '') + '" data-len="' + n + '">' + n + ' 位數</button>';
            }).join('') +
            '<button type="button" id="mem-reroll" class="btn btn-amber">🎲 換一組新數字</button>' +
          '</div>'
        : '';

      var timerBar =
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px;">' +
          '<span style="font-weight:700;color:var(--ink-secondary);">自動隱藏計時：</span>' +
          [0, 3, 5, 8].map(function (sec) {
            return '<button type="button" class="btn btn-chip' + (timerSec === sec ? ' is-active' : '') + '" data-tm="' + sec + '">' +
              (sec === 0 ? '手動隱藏' : sec + ' 秒') + '</button>';
          }).join('') +
        '</div>';

      var stageInner = hidden
        ? '<div class="memory-hidden-msg">🙈 數字已隱藏</div>' +
          '<div style="font-size:1.25rem;color:var(--ink-secondary);font-weight:700;">請長者口頭複述剛才看到的數字</div>' +
          (showTherapistPeek
            ? '<div class="memory-therapist-cue">治療師核對：順背 <strong>' + escapeHtml(spaced) + '</strong> ｜ 倒背 <strong>' + escapeHtml(reversed) + '</strong></div>'
            : '<button type="button" id="mem-peek" class="btn btn-ghost" style="min-height:42px;font-size:0.95rem;">👀 治療師偷睇答案（細字）</button>')
        : '<div class="memory-digits">' + escapeHtml(digits) + '</div>' +
          (timerSec > 0 ? '<div class="memory-countdown-bar"><div id="mem-bar" class="memory-countdown-fill" style="width:100%;"></div></div>' : '') +
          '<div class="memory-therapist-cue">順背：<strong>' + escapeHtml(spaced) + '</strong> ｜ 倒背參考：<strong>' + escapeHtml(reversed) + '</strong></div>';

      var footerHtml = mode === 'preset'
        ? '<div class="nav-footer">' +
            '<button type="button" id="mem-prev" class="btn btn-soft btn-lg"' + (idx === 0 ? ' disabled' : '') + '>← 上一關</button>' +
            '<div class="progress-dots">' +
              presets.map(function (_, i) {
                return '<button type="button" class="dot-btn' + (i === idx ? ' is-active' : '') + '" data-dot="' + i + '">' + (i + 1) + '</button>';
              }).join('') +
            '</div>' +
            '<button type="button" id="mem-next" class="btn btn-primary btn-lg"' + (idx === presets.length - 1 ? ' disabled' : '') + '>下一關 →</button>' +
          '</div>'
        : '';

      container.innerHTML =
        '<div class="panel">' +
          '<div class="section-header">' +
            '<div class="tab-bar">' +
              '<button type="button" class="tab-btn' + (mode === 'preset' ? ' is-active' : '') + '" data-mode="preset">原版 5 關（3–7 位）</button>' +
              '<button type="button" class="tab-btn' + (mode === 'random' ? ' is-active' : '') + '" data-mode="random">🎲 隨機數字</button>' +
            '</div>' +
            '<div style="font-size:1.15rem;font-weight:800;color:var(--c-cog);">' + escapeHtml(titleText) + '</div>' +
          '</div>' +
          lenBar +
          timerBar +
          '<div class="memory-stage">' + stageInner + '</div>' +
          '<div class="memory-toolbar">' +
            '<button type="button" id="mem-speak" class="btn btn-speak btn-lg">🔊 慢速讀出數字</button>' +
            '<button type="button" id="mem-toggle" class="btn btn-primary btn-lg">' + (hidden ? '👁️ 顯示答案核對' : '🙈 隱藏數字') + '</button>' +
          '</div>' +
          footerHtml +
        '</div>';

      // 若開啟倒數且目前顯示數字，自動開始計時
      if (!hidden && timerSec > 0) {
        var totalMs = timerSec * 1000;
        var started = Date.now();
        var bar = container.querySelector('#mem-bar');
        countdownInterval = setInterval(function () {
          var elapsed = Date.now() - started;
          var pct = Math.max(0, 100 - (elapsed / totalMs) * 100);
          if (bar) bar.style.width = pct + '%';
          if (elapsed >= totalMs) {
            clearTimer();
            hidden = true;
            showTherapistPeek = false;
            render();
          }
        }, 80);
      }

      container.querySelector('#mem-speak').addEventListener('click', function () {
        window.WardSpeech.speak(speakDigits, { rate: 0.72 });
      });

      container.querySelector('#mem-toggle').addEventListener('click', function () {
        hidden = !hidden;
        showTherapistPeek = false;
        if (!hidden) window.WardSound.playReveal();
        render();
      });

      var peekBtn = container.querySelector('#mem-peek');
      if (peekBtn) {
        peekBtn.addEventListener('click', function () {
          showTherapistPeek = true;
          render();
        });
      }

      Array.prototype.forEach.call(container.querySelectorAll('[data-mode]'), function (t) {
        t.addEventListener('click', function () {
          mode = t.getAttribute('data-mode');
          hidden = false;
          showTherapistPeek = false;
          render();
        });
      });

      Array.prototype.forEach.call(container.querySelectorAll('[data-tm]'), function (t) {
        t.addEventListener('click', function () {
          timerSec = Number(t.getAttribute('data-tm'));
          hidden = false;
          showTherapistPeek = false;
          render();
        });
      });

      Array.prototype.forEach.call(container.querySelectorAll('[data-len]'), function (t) {
        t.addEventListener('click', function () {
          randLen = Number(t.getAttribute('data-len'));
          randDigits = generateDigits(randLen);
          hidden = false;
          showTherapistPeek = false;
          render();
        });
      });

      var reroll = container.querySelector('#mem-reroll');
      if (reroll) {
        reroll.addEventListener('click', function () {
          randDigits = generateDigits(randLen);
          hidden = false;
          showTherapistPeek = false;
          render();
        });
      }

      if (mode === 'preset') {
        container.querySelector('#mem-prev').addEventListener('click', function () { idx = Math.max(0, idx - 1); hidden = false; render(); });
        container.querySelector('#mem-next').addEventListener('click', function () { idx = Math.min(presets.length - 1, idx + 1); hidden = false; render(); });
        Array.prototype.forEach.call(container.querySelectorAll('[data-dot]'), function (d) {
          d.addEventListener('click', function () { idx = Number(d.getAttribute('data-dot')); hidden = false; render(); });
        });
      }
    }

    setCleanup(function () {
      clearTimer();
      window.WardSpeech.stop();
    });
    render();
  }

  /* ========================================================================
     模組 3：懷緬治療（分類相簿 ＋ 手勢滑動 ＋ 治療師引導提問提示）
     ======================================================================== */
  function renderReminiscence(container, data, openLightbox) {
    var cats = (data.reminiscence && data.reminiscence.categories) || [];
    var catIdx = 0;
    var itemIdx = 0;
    var showTitle = true;
    var showPrompts = false;

    function render() {
      window.WardSpeech.stop();
      var cat = cats[catIdx];
      if (!cat) return;
      var items = cat.items || [];
      itemIdx = Math.max(0, Math.min(items.length - 1, itemIdx));
      var item = items[itemIdx];

      var tabs = cats.map(function (c, i) {
        return '<button type="button" class="tab-btn' + (i === catIdx ? ' is-active' : '') + '" data-cat="' + i + '">' +
          escapeHtml(c.title) + '（' + c.items.length + '）</button>';
      }).join('');

      var dots = items.map(function (_, i) {
        return '<button type="button" class="dot-btn' + (i === itemIdx ? ' is-active' : '') + '" data-dot="' + i + '">' + (i + 1) + '</button>';
      }).join('');

      var promptsHtml = (item.prompts || []).map(function (p) {
        return '<li><span>' + escapeHtml(p) + '</span> ' +
          '<button type="button" class="btn btn-tool js-speak" style="min-height:34px;padding:3px 10px;margin-left:6px;" data-speak="' + escapeHtml(p) + '">🔊</button></li>';
      }).join('');

      container.innerHTML =
        '<div class="panel rem-stage">' +
          '<div class="section-header" style="margin-bottom:4px;">' +
            '<div class="tab-bar">' + tabs + '</div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
              '<button type="button" id="rem-toggle-title" class="btn btn-soft">' + (showTitle ? '🏷️ 隱藏名稱（讓長者猜）' : '🏷️ 顯示名稱') + '</button>' +
              '<button type="button" id="rem-toggle-prompt" class="btn btn-amber">' + (showPrompts ? '▲ 收起引導提問' : '💬 治療師引導提問提示') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="rem-photo-row">' +
            '<button type="button" id="rem-prev" class="rem-arrow-btn" aria-label="上一張"' + (itemIdx === 0 ? ' disabled' : '') + '>‹</button>' +
            '<div class="rem-frame" id="rem-frame" title="點擊放大相片">' +
              '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.title) + '">' +
              '<span class="rem-zoom-badge">🔍 點擊放大</span>' +
            '</div>' +
            '<button type="button" id="rem-next" class="rem-arrow-btn" aria-label="下一張"' + (itemIdx === items.length - 1 ? ' disabled' : '') + '>›</button>' +
          '</div>' +
          '<div class="rem-info-bar">' +
            '<h3 class="rem-item-title">' + (showTitle ? escapeHtml(item.title) : '猜猜這是什麼懷舊事物？') + '</h3>' +
            '<div class="progress-dots">' + dots + '</div>' +
          '</div>' +
          (showPrompts
            ? '<div class="prompt-drawer">' +
                '<h4>💬 治療師引導對話建議（點擊 🔊 可直接廣東話朗讀）：</h4>' +
                '<ul class="prompt-list">' + promptsHtml + '</ul>' +
              '</div>'
            : '') +
        '</div>';

      bindSpeakButtons(container);

      var frame = container.querySelector('#rem-frame');
      frame.addEventListener('click', function () {
        openLightbox(item.image, showTitle ? item.title : '');
      });

      var touchStartX = null;
      frame.addEventListener('touchstart', function (e) {
        if (e.touches && e.touches.length === 1) touchStartX = e.touches[0].clientX;
      }, { passive: true });
      frame.addEventListener('touchend', function (e) {
        if (touchStartX === null || !e.changedTouches || !e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (dx > 60 && itemIdx > 0) { itemIdx--; render(); }
        else if (dx < -60 && itemIdx < items.length - 1) { itemIdx++; render(); }
      }, { passive: true });

      container.querySelector('#rem-prev').addEventListener('click', function () { if (itemIdx > 0) { itemIdx--; render(); } });
      container.querySelector('#rem-next').addEventListener('click', function () { if (itemIdx < items.length - 1) { itemIdx++; render(); } });
      container.querySelector('#rem-toggle-title').addEventListener('click', function () { showTitle = !showTitle; render(); });
      container.querySelector('#rem-toggle-prompt').addEventListener('click', function () { showPrompts = !showPrompts; render(); });

      Array.prototype.forEach.call(container.querySelectorAll('[data-cat]'), function (t) {
        t.addEventListener('click', function () { catIdx = Number(t.getAttribute('data-cat')); itemIdx = 0; render(); });
      });
      Array.prototype.forEach.call(container.querySelectorAll('[data-dot]'), function (d) {
        d.addEventListener('click', function () { itemIdx = Number(d.getAttribute('data-dot')); render(); });
      });
    }

    setCleanup(function () { window.WardSpeech.stop(); });
    render();
  }

  /* ========================================================================
     模組 4：反應力訓練活動（嵌入式 3D 認知遊戲）
     ======================================================================== */
  function renderCogGame(container, data) {
    window.WardSpeech.stop();
    window.WardSound.stopClip();
    var entry = (data.cogGame && data.cogGame.entry) || 'cog-game/index.html';

    container.innerHTML =
      '<div class="cog-game-shell">' +
        '<iframe id="cog-game-frame" class="cog-game-iframe" src="' + escapeHtml(entry) + '" title="反應力訓練活動" allow="autoplay; fullscreen"></iframe>' +
      '</div>';

    var frame = container.querySelector('#cog-game-frame');
    setCleanup(function () {
      if (frame) {
        try { frame.src = 'about:blank'; } catch (e) {}
      }
    });
  }

  window.WardModules = {
    cleanup: function () { setCleanup(null); },
    renderRealityOrientation: renderRealityOrientation,
    renderCognitiveHub: renderCognitiveHub,
    renderNaming: renderNaming,
    renderCalculation: renderCalculation,
    renderLanguage: renderLanguage,
    renderMemory: renderMemory,
    renderReminiscence: renderReminiscence,
    renderCogGame: renderCogGame
  };
})();
