// 婚礼邀请函 Web 版逻辑（从小程序 index.js / gallery.js 迁移）
(function () {
  var CFG = window.WEDDING_CONFIG;
  var STORAGE_KEY = 'rsvp_form';
  var INTRO_KEY = 'rsvp_intro_done';
  var INTRO_TTL = 60 * 60 * 1000; // 1 小时

  var $ = function (id) { return document.getElementById(id); };
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // 表单状态
  var form = {
    contactName: '', contactPhone: '', arriveDate: '', arriveTime: '',
    transport: '', trainFlightNo: '', checkIn: '', checkOut: '',
    roomType: '', guests: [{ name: '' }], remark: '',
  };
  var submitting = false;
  var submitted = false;

  // ---------- 初始化 ----------
  function init() {
    $('heroImg').src = CFG.heroImage;
    positionHotspots();
    window.addEventListener('resize', positionHotspots);
    $('heroImg').addEventListener('load', positionHotspots);

    buildChips();
    renderGuests();
    loadSaved();
    bindEvents();

    $('videoTitle').textContent = CFG.video.title || '我们的婚纱视频';

    // 进入引导（与小程序一致：过期或未响应则弹出）
    if (introExpired()) showIntro(true);
  }

  // ---------- 主图热区定位 ----------
  function positionHotspots() {
    var img = $('heroImg');
    var w = img.clientWidth, h = img.clientHeight;
    if (!w || !h) return;
    place($('hotNav'), CFG.heroButtons.nav, w, h);
    place($('hotGame'), CFG.heroButtons.game, w, h);
  }
  function place(el, b, w, h) {
    el.style.top = (b.topPct / 100 * h) + 'px';
    el.style.left = (b.leftPct / 100 * w) + 'px';
    el.style.width = (b.widthPct / 100 * w) + 'px';
    el.style.height = (b.heightPct / 100 * h) + 'px';
  }

  // ---------- 引导 ----------
  function introExpired() {
    try {
      var rec = JSON.parse(localStorage.getItem(INTRO_KEY) || 'null');
      if (!rec || !rec.ts) return true;
      return (Date.now() - rec.ts) > INTRO_TTL;
    } catch (e) { return true; }
  }
  function markIntro(choice) {
    try { localStorage.setItem(INTRO_KEY, JSON.stringify({ choice: choice, ts: Date.now() })); } catch (e) {}
  }
  function showIntro(v) { $('introMask').hidden = !v; }

  // ---------- 弹层 ----------
  function openForm() { markIntro('yes'); showIntro(false); $('sheet').hidden = false; }
  function closeForm() { $('sheet').hidden = true; }
  function showPopup(title, content) {
    $('popupTitle').textContent = title;
    $('popupText').textContent = content;
    $('popupMask').hidden = false;
  }
  function closePopup() { $('popupMask').hidden = true; }

  // ---------- 导航 ----------
  function openLocation() {
    var w = CFG.wedding;
    var lat = w.hotelLat, lng = w.hotelLng;
    var name = encodeURIComponent(w.hotelName);
    var addr = encodeURIComponent(w.hotelAddress);
    var ua = navigator.userAgent;
    var url;
    if (/iPhone|iPad|iPod|Macintosh/.test(ua)) {
      // Apple 地图（iOS 会跳高德/系统地图选择）
      url = 'https://maps.apple.com/?q=' + name + '&ll=' + lat + ',' + lng;
    } else {
      // 高德地图网页/唤起（gcj02 坐标）
      url = 'https://uri.amap.com/marker?position=' + lng + ',' + lat + '&name=' + name + '&src=wedding&coordinate=gaode&callnative=1';
    }
    window.open(url, '_blank');
  }

  // ---------- 婚纱照墙（视频） ----------
  function openGallery() {
    var v = $('weddingVideo');
    if (!v.src) {
      v.src = CFG.video.src;
      if (CFG.video.poster) v.poster = CFG.video.poster;
    }
    $('gallery').hidden = false;
  }
  function closeGallery() {
    var v = $('weddingVideo');
    try { v.pause(); } catch (e) {}
    $('gallery').hidden = true;
  }

  // ---------- 表单：chips ----------
  function buildChips() {
    var t = $('transportChips');
    CFG.transports.forEach(function (item) {
      var el = document.createElement('div');
      el.className = 'chip';
      el.textContent = item;
      el.addEventListener('click', function () { selectTransport(item); });
      el.dataset.val = item;
      t.appendChild(el);
    });
    var r = $('roomChips');
    CFG.roomTypes.forEach(function (item) {
      var el = document.createElement('div');
      el.className = 'chip';
      el.textContent = item;
      el.addEventListener('click', function () { selectRoom(item); });
      el.dataset.val = item;
      r.appendChild(el);
    });
  }
  function refreshChips() {
    Array.prototype.forEach.call($('transportChips').children, function (el) {
      el.classList.toggle('chip-on', form.transport === el.dataset.val);
    });
    Array.prototype.forEach.call($('roomChips').children, function (el) {
      el.classList.toggle('chip-on', form.roomType === el.dataset.val);
    });
  }
  function selectTransport(val) {
    form.transport = val;
    if (val !== '高铁' && val !== '飞机') form.trainFlightNo = '';
    var show = (val === '高铁' || val === '飞机');
    $('trainFlightField').hidden = !show;
    $('trainFlightLabel').textContent = (val === '高铁' ? '高铁车次（如有）' : '航班号（如有）');
    var tf = document.querySelector('[data-key="trainFlightNo"]');
    if (tf) { tf.placeholder = (val === '高铁' ? '如 G1234' : '如 CA1234'); tf.value = form.trainFlightNo; }
    refreshChips();
  }
  function selectRoom(val) { form.roomType = val; refreshChips(); }

  // ---------- 表单：入住人 ----------
  function renderGuests() {
    var list = $('guestList');
    list.innerHTML = '';
    form.guests.forEach(function (g, index) {
      var row = document.createElement('div');
      row.className = 'guest';
      var inp = document.createElement('input');
      inp.className = 'input guest-input';
      inp.placeholder = '第 ' + (index + 1) + ' 位入住人姓名';
      inp.value = g.name || '';
      inp.addEventListener('input', function (e) { form.guests[index].name = e.target.value; });
      row.appendChild(inp);
      if (form.guests.length > 1) {
        var del = document.createElement('div');
        del.className = 'del-btn';
        del.textContent = '✕';
        del.addEventListener('click', function () {
          form.guests.splice(index, 1);
          renderGuests();
        });
        row.appendChild(del);
      }
      list.appendChild(row);
    });
  }
  function addGuest() { form.guests.push({ name: '' }); renderGuests(); }

  // ---------- 表单：字段输入 ----------
  function bindFieldInputs() {
    document.querySelectorAll('[data-key]').forEach(function (el) {
      var key = el.dataset.key;
      if (key === 'trainFlightNo') { el.addEventListener('input', function (e) { form.trainFlightNo = e.target.value; }); return; }
      el.addEventListener('input', function (e) { form[key] = e.target.value; });
      el.addEventListener('change', function (e) { form[key] = e.target.value; });
    });
  }

  // ---------- 载入本地已保存 ----------
  function loadSaved() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        Object.keys(form).forEach(function (k) {
          if (saved[k] !== undefined) form[k] = saved[k];
        });
        if (!form.guests || !form.guests.length) form.guests = [{ name: '' }];
      }
      submitted = !!localStorage.getItem('rsvp_submitted');
    } catch (e) {}
    // 回填 DOM
    document.querySelectorAll('[data-key]').forEach(function (el) {
      var k = el.dataset.key;
      if (form[k] !== undefined && k !== 'guests') el.value = form[k];
    });
    if (form.transport) selectTransport(form.transport);
    refreshChips();
    renderGuests();
    updateSubmitLabel();
  }
  function updateSubmitLabel() {
    $('submitBtn').textContent = submitted ? '重新提交' : '提交入住信息';
  }

  // ---------- 校验 & 提交 ----------
  function validate() {
    var f = form;
    if (!f.contactName.trim()) return '请填写您的称呼';
    if (!/^\d{6,}$/.test(f.contactPhone.trim())) return '请填写正确的联系电话';
    if (!f.arriveDate) return '请选择预计到达日期';
    if (!f.roomType) return '请选择期望房型';
    if (!f.guests.some(function (g) { return g.name.trim(); })) return '请至少填写一位入住人姓名';
    return null;
  }

  function submit() {
    if (submitting) return;
    var err = validate();
    if (err) { toast(err); return; }

    var f = form;
    var payload = Object.assign({}, f, {
      contactName: f.contactName.trim(),
      contactPhone: f.contactPhone.trim(),
      guests: f.guests.map(function (g) { return { name: (g.name || '').trim() }; }).filter(function (g) { return g.name; }),
      submitAt: Date.now(),
      submitAtText: new Date().toLocaleString(),
    });

    submitting = true;
    $('submitBtn').disabled = true;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(form)); } catch (e) {}
    markIntro('submitted');

    // 同步保存到本地汇总列表（离线兜底）
    try {
      var list = JSON.parse(localStorage.getItem('rsvp_list') || '[]');
      list.push(payload);
      localStorage.setItem('rsvp_list', JSON.stringify(list));
    } catch (e) {}

    // 提交到后端（若部署了 /api/rsvp；失败也不影响体验，数据已在本地）
    fetch('/api/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'submit', payload: payload }),
    }).then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function () { done(true, '提交成功，感谢您！'); })
      .catch(function () { done(true, '已保存，感谢您！'); });
  }

  function done(ok, msg) {
    submitting = false;
    $('submitBtn').disabled = false;
    submitted = ok;
    updateSubmitLabel();
    if (ok) {
      try { localStorage.setItem('rsvp_submitted', '1'); } catch (e) {}
      toast(msg || '提交成功');
      closeForm();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      toast(msg || '提交失败');
    }
  }

  // ---------- toast ----------
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 1800);
  }

  // ---------- 事件绑定 ----------
  function bindEvents() {
    $('hotNav').addEventListener('click', openLocation);
    $('hotGame').addEventListener('click', function () { showPopup('游戏彩蛋', CFG.popup.game); });
    $('btnTravel').addEventListener('click', function () { showPopup('出行攻略', CFG.popup.travel); });
    $('btnGallery').addEventListener('click', openGallery);
    $('btnRsvp').addEventListener('click', openForm);

    $('introYes').addEventListener('click', function () { markIntro('yes'); showIntro(false); $('sheet').hidden = false; });
    $('introNo').addEventListener('click', function () { markIntro('no'); showIntro(false); });

    $('sheetClose').addEventListener('click', closeForm);
    $('submitBtn').addEventListener('click', submit);
    $('addGuest').addEventListener('click', addGuest);

    $('popupClose').addEventListener('click', closePopup);
    $('popupMask').addEventListener('click', function (e) { if (e.target === $('popupMask')) closePopup(); });

    $('galleryBack').addEventListener('click', closeGallery);

    bindFieldInputs();

    // 到达日期默认最小值为今天
    var minDate = todayStr();
    document.querySelectorAll('input[type="date"]').forEach(function (el) { el.min = minDate; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
