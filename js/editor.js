/* ==========================================================================
   離線「內容設定助手（editor.html）」互動邏輯（精簡四大模組版）
   讓職業治療師同事免編程修改設定並匯出全新 data/content.js
   ========================================================================== */
(function () {
  var state = JSON.parse(JSON.stringify(window.WARD_TRAINING_DATA || {}));
  var activeTab = 'settings';
  var remCatIdx = 0;
  var namingCatIdx = 0;
  var langSetIdx = 0;
  var toastTimer = null;

  var elWs = document.getElementById('ed-workspace');
  var elToast = document.getElementById('toast');

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.remove('is-hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { elToast.classList.add('is-hidden'); }, 2800);
  }

  function render() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-edtab]'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-edtab') === activeTab);
    });
    if (activeTab === 'settings') renderSettings();
    else if (activeTab === 'reminiscence') renderReminiscence();
    else if (activeTab === 'naming') renderNaming();
    else if (activeTab === 'language') renderLanguage();
  }

  /* ---------- 1. 基本與病房設定 ---------- */
  function renderSettings() {
    var s = state.settings || (state.settings = {});
    elWs.innerHTML =
      '<div class="ed-card">' +
        '<h3 style="margin-top:0;">醫院與預設病房設定</h3>' +
        '<div class="ed-grid-2">' +
          '<div class="form-group">' +
            '<label>主頁醫院／部門標題</label>' +
            '<input class="text-input" id="f-hospitalTitle" value="' + esc(s.hospitalTitle) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label>主頁副標題</label>' +
            '<input class="text-input" id="f-appSubtitle" value="' + esc(s.appSubtitle) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label>現實導向「地點」預設答案</label>' +
            '<input class="text-input" id="f-wardLocation" value="' + esc(s.wardLocation) + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label>現實導向「地點」補充說明</label>' +
            '<input class="text-input" id="f-wardLocationDetail" value="' + esc(s.wardLocationDetail) + '">' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="ed-card">' +
        '<h3 style="margin-top:0;">記憶訓練（原版數字關卡）</h3>' +
        '<p class="muted-small" style="margin-top:0;">可修改 5 個預設關卡的數字序列（長者練習時亦可隨時切換至隨機出題）。</p>' +
        (state.memory && state.memory.presetSequences ? state.memory.presetSequences.map(function (seq, i) {
          return '<div class="ed-grid-2" style="margin-bottom:10px;">' +
            '<input class="text-input" data-mem-lbl="' + i + '" value="' + esc(seq.label) + '" placeholder="關卡名稱">' +
            '<input class="text-input" data-mem-dig="' + i + '" value="' + esc(seq.digits) + '" placeholder="數字例如 742">' +
          '</div>';
        }).join('') : '') +
      '</div>';

    ['hospitalTitle', 'appSubtitle', 'wardLocation', 'wardLocationDetail'].forEach(function (k) {
      elWs.querySelector('#f-' + k).addEventListener('input', function (e) { s[k] = e.target.value; });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-mem-lbl]'), function (inp) {
      inp.addEventListener('input', function (e) { state.memory.presetSequences[Number(inp.getAttribute('data-mem-lbl'))].label = e.target.value; });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-mem-dig]'), function (inp) {
      inp.addEventListener('input', function (e) { state.memory.presetSequences[Number(inp.getAttribute('data-mem-dig'))].digits = e.target.value.replace(/[^0-9]/g, ''); });
    });
  }

  /* ---------- 2. 懷緬治療相簿 ---------- */
  function renderReminiscence() {
    var cats = (state.reminiscence && state.reminiscence.categories) || [];
    var cat = cats[remCatIdx] || cats[0];
    if (!cat) return;

    elWs.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">' +
        '<div class="tab-bar">' +
          cats.map(function (c, i) {
            return '<button type="button" class="btn btn-chip' + (i === remCatIdx ? ' is-active' : '') + '" data-rcat="' + i + '">' +
              esc(c.title) + '（' + c.items.length + '）</button>';
          }).join('') +
        '</div>' +
        '<button type="button" id="ed-add-rem" class="btn btn-primary">＋ 新增懷舊相片</button>' +
      '</div>' +
      cat.items.map(function (item, idx) {
        return '<div class="ed-card">' +
          '<div class="ed-card-head">' +
            '<strong>第 ' + (idx + 1) + ' 張：' + esc(item.title || '未命名') + '</strong>' +
            '<button type="button" class="btn btn-danger-soft" data-del-rem="' + idx + '">🗑 刪除此項</button>' +
          '</div>' +
          '<div class="ed-row-media">' +
            '<img class="ed-thumb" id="rem-prev-' + idx + '" src="' + esc(item.image) + '" alt="預覽">' +
            '<div style="display:flex;flex-direction:column;gap:10px;">' +
              '<div class="ed-grid-2">' +
                '<div class="form-group"><label>懷舊事物名稱</label><input class="text-input" data-rem-title="' + idx + '" value="' + esc(item.title) + '"></div>' +
                '<div class="form-group"><label>圖片相對路徑</label><input class="text-input" data-rem-img="' + idx + '" value="' + esc(item.image) + '" placeholder="media/images/reminiscence/xxx.jpg"></div>' +
              '</div>' +
              '<div class="form-group">' +
                '<label>治療師引導提問提示（每行一條問題）</label>' +
                '<textarea class="ed-textarea" data-rem-prompts="' + idx + '">' + esc((item.prompts || []).join('\n')) + '</textarea>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');

    Array.prototype.forEach.call(elWs.querySelectorAll('[data-rcat]'), function (b) {
      b.addEventListener('click', function () { remCatIdx = Number(b.getAttribute('data-rcat')); render(); });
    });
    elWs.querySelector('#ed-add-rem').addEventListener('click', function () {
      cat.items.push({
        id: 'rem-custom-' + Date.now(),
        title: '新懷舊相片',
        image: 'media/images/reminiscence/',
        prompts: ['你以前有冇見過或用過呢樣嘢？', '可唔可以分享下相關嘅回憶？']
      });
      render();
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-del-rem]'), function (b) {
      b.addEventListener('click', function () {
        if (cat.items.length <= 1) { showToast('每個分類最少保留一項'); return; }
        cat.items.splice(Number(b.getAttribute('data-del-rem')), 1);
        render();
      });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-rem-title]'), function (inp) {
      inp.addEventListener('input', function (e) { cat.items[Number(inp.getAttribute('data-rem-title'))].title = e.target.value; });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-rem-img]'), function (inp) {
      inp.addEventListener('input', function (e) {
        var i = Number(inp.getAttribute('data-rem-img'));
        cat.items[i].image = e.target.value.trim();
        var im = elWs.querySelector('#rem-prev-' + i);
        if (im) im.src = cat.items[i].image;
      });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-rem-prompts]'), function (ta) {
      ta.addEventListener('input', function (e) {
        var i = Number(ta.getAttribute('data-rem-prompts'));
        cat.items[i].prompts = e.target.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      });
    });
  }

  /* ---------- 3. 命名題庫 ---------- */
  function renderNaming() {
    var cats = (state.naming && state.naming.categories) || [];
    var cat = cats[namingCatIdx] || cats[0];
    if (!cat) return;

    elWs.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">' +
        '<div class="tab-bar">' +
          cats.map(function (c, i) {
            return '<button type="button" class="btn btn-chip' + (i === namingCatIdx ? ' is-active' : '') + '" data-ncat="' + i + '">' +
              esc(c.title) + '（' + c.items.length + '）</button>';
          }).join('') +
        '</div>' +
        '<button type="button" id="ed-add-nam" class="btn btn-primary">＋ 新增命名題目</button>' +
      '</div>' +
      cat.items.map(function (item, idx) {
        return '<div class="ed-card">' +
          '<div class="ed-card-head">' +
            '<strong>第 ' + (idx + 1) + ' 題（答案：' + esc(item.answer) + '）</strong>' +
            '<button type="button" class="btn btn-danger-soft" data-del-nam="' + idx + '">🗑 刪除</button>' +
          '</div>' +
          '<div class="ed-row-media">' +
            '<img class="ed-thumb" id="nam-prev-' + idx + '" src="' + esc(item.image) + '" alt="預覽">' +
            '<div class="ed-grid-2">' +
              '<div class="form-group"><label>圖片路徑</label><input class="text-input" data-nam-img="' + idx + '" value="' + esc(item.image) + '"></div>' +
              '<div class="form-group"><label>聲音路徑（可留空）</label><input class="text-input" data-nam-aud="' + idx + '" value="' + esc(item.audio || '') + '"></div>' +
              '<div class="form-group"><label>全部選項（以逗號分隔）</label><input class="text-input" data-nam-opts="' + idx + '" value="' + esc((item.options || []).join('，')) + '"></div>' +
              '<div class="form-group"><label>正確答案（須與其中一個選項相同）</label><input class="text-input" data-nam-ans="' + idx + '" value="' + esc(item.answer) + '"></div>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('');

    Array.prototype.forEach.call(elWs.querySelectorAll('[data-ncat]'), function (b) {
      b.addEventListener('click', function () { namingCatIdx = Number(b.getAttribute('data-ncat')); render(); });
    });
    elWs.querySelector('#ed-add-nam').addEventListener('click', function () {
      var sampleOpts = cat.items[0] ? cat.items[0].options.slice() : ['選項一', '選項二', '選項三', '選項四', '選項五'];
      cat.items.push({ id: 'nam-custom-' + Date.now(), image: 'media/images/naming/', audio: '', options: sampleOpts, answer: sampleOpts[0] });
      render();
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-del-nam]'), function (b) {
      b.addEventListener('click', function () {
        if (cat.items.length <= 1) { showToast('每個分類最少保留一題'); return; }
        cat.items.splice(Number(b.getAttribute('data-del-nam')), 1);
        render();
      });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-nam-img]'), function (inp) {
      inp.addEventListener('input', function (e) {
        var i = Number(inp.getAttribute('data-nam-img'));
        cat.items[i].image = e.target.value.trim();
        var im = elWs.querySelector('#nam-prev-' + i);
        if (im) im.src = cat.items[i].image;
      });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-nam-aud]'), function (inp) {
      inp.addEventListener('input', function (e) { cat.items[Number(inp.getAttribute('data-nam-aud'))].audio = e.target.value.trim(); });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-nam-opts]'), function (inp) {
      inp.addEventListener('input', function (e) {
        cat.items[Number(inp.getAttribute('data-nam-opts'))].options = e.target.value.split(/[,，、]/).map(function (x) { return x.trim(); }).filter(Boolean);
      });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-nam-ans]'), function (inp) {
      inp.addEventListener('input', function (e) { cat.items[Number(inp.getAttribute('data-nam-ans'))].answer = e.target.value.trim(); });
    });
  }

  /* ---------- 4. 成語填充 ---------- */
  function renderLanguage() {
    var sets = (state.language && state.language.sets) || [];
    var set = sets[langSetIdx] || sets[0];
    if (!set) return;

    elWs.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">' +
        '<div class="tab-bar">' +
          sets.map(function (s, i) {
            return '<button type="button" class="btn btn-chip' + (i === langSetIdx ? ' is-active' : '') + '" data-lset="' + i + '">' + esc(s.title) + '</button>';
          }).join('') +
        '</div>' +
        '<div style="display:flex;gap:10px;">' +
          '<button type="button" id="ed-add-lset" class="btn btn-soft">＋ 新增組別</button>' +
          '<button type="button" id="ed-add-idiom" class="btn btn-primary">＋ 新增成語</button>' +
        '</div>' +
      '</div>' +
      set.items.map(function (it, idx) {
        var chars = Array.from(it.full || '');
        var preview = chars.map(function (c, ci) { return ci === it.blankIndex ? '【？】' : c; }).join('');
        return '<div class="ed-card">' +
          '<div class="ed-card-head">' +
            '<strong>題目預覽：' + esc(preview) + '</strong>' +
            '<button type="button" class="btn btn-danger-soft" data-del-id="' + idx + '">🗑 刪除</button>' +
          '</div>' +
          '<div class="ed-grid-2">' +
            '<div class="form-group"><label>完整四字成語</label><input class="text-input" data-id-full="' + idx + '" value="' + esc(it.full) + '"></div>' +
            '<div class="form-group"><label>挖空第幾個字（0=第1字，3=第4字）</label>' +
              '<select class="text-input" data-id-blank="' + idx + '">' +
                [0, 1, 2, 3].map(function (n) {
                  return '<option value="' + n + '"' + (it.blankIndex === n ? ' selected' : '') + '>第 ' + (n + 1) + ' 字（' + esc(chars[n] || '') + '）</option>';
                }).join('') +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="form-group" style="margin-top:10px;"><label>簡短白話解說</label><input class="text-input" data-id-mean="' + idx + '" value="' + esc(it.meaning) + '"></div>' +
        '</div>';
      }).join('');

    Array.prototype.forEach.call(elWs.querySelectorAll('[data-lset]'), function (b) {
      b.addEventListener('click', function () { langSetIdx = Number(b.getAttribute('data-lset')); render(); });
    });
    elWs.querySelector('#ed-add-lset').addEventListener('click', function () {
      sets.push({
        id: 'lang-set-' + (sets.length + 1),
        title: '成語填充（第 ' + (sets.length + 1) + ' 組）',
        items: [{ id: 'idiom-' + Date.now(), full: '一舉兩得', blankIndex: 2, meaning: '做一件事同時得到兩種好處。' }]
      });
      langSetIdx = sets.length - 1;
      render();
    });
    elWs.querySelector('#ed-add-idiom').addEventListener('click', function () {
      set.items.push({ id: 'idiom-' + Date.now(), full: '守株待兔', blankIndex: 3, meaning: '比喻唔主動努力，只想靠運氣。' });
      render();
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-del-id]'), function (b) {
      b.addEventListener('click', function () {
        if (set.items.length <= 1) { showToast('每組最少保留一條成語'); return; }
        set.items.splice(Number(b.getAttribute('data-del-id')), 1);
        render();
      });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-id-full]'), function (inp) {
      inp.addEventListener('change', function (e) { set.items[Number(inp.getAttribute('data-id-full'))].full = e.target.value.trim(); render(); });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-id-blank]'), function (sel) {
      sel.addEventListener('change', function (e) { set.items[Number(sel.getAttribute('data-id-blank'))].blankIndex = Number(e.target.value); render(); });
    });
    Array.prototype.forEach.call(elWs.querySelectorAll('[data-id-mean]'), function (inp) {
      inp.addEventListener('input', function (e) { set.items[Number(inp.getAttribute('data-id-mean'))].meaning = e.target.value; });
    });
  }

  /* ---------- 匯入與匯出 content.js ---------- */
  document.getElementById('ed-export-btn').addEventListener('click', function () {
    var content =
      '/* ==========================================================================\n' +
      '   病房長者訓練系統 — 核心內容設定檔（由 editor.html 匯出）\n' +
      '   匯出時間：' + new Date().toLocaleString('zh-HK') + '\n' +
      '   ========================================================================== */\n\n' +
      'window.WARD_TRAINING_DATA = ' + JSON.stringify(state, null, 2) + ';\n';

    var blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'content.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('已下載 content.js！請放入 data/ 資料夾覆蓋原檔。');
  });

  document.getElementById('ed-import-file').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result || '');
        var start = text.indexOf('{');
        var end = text.lastIndexOf('}');
        if (start === -1 || end === -1) throw new Error('格式無效');
        state = JSON.parse(text.slice(start, end + 1));
        render();
        showToast('已成功匯入設定檔內容！');
      } catch (err) {
        showToast('匯入失敗：請確認揀選正確嘅 content.js 檔案');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-edtab]'), function (b) {
    b.addEventListener('click', function () {
      activeTab = b.getAttribute('data-edtab');
      render();
    });
  });

  render();
})();
