/**
 * QR Maker (inside A5 QR Poster) and the "Get this app" QR on the About page.
 * The QR library (public/lib/qrcode.js) is loaded only when first needed.
 */
import { state as app } from '../../core/state';
import { toast } from '../../core/toast';
import { qpaint } from './qr-poster';

export function init() {
  function el(tag: string, cls?: string | null, txt?: string): any {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function gid(id) {
    return document.getElementById(id);
  }
  function T(m) {
    toast(m);
  }
  function bytes(s) {
    try {
      return new TextEncoder().encode(s).length;
    } catch (e) {
      return s.length;
    }
  }

  /* ---------- lazy-load lib/qrcode.js ---------- */
  var libState = 0; // 0 none, 1 loading, 2 ready, 3 failed
  var pending = [];
  var qrh = null;
  function setHint(m) {
    if (qrh) qrh.textContent = m;
  }
  function libReady() {
    libState = 2;
    var f = pending;
    pending = [];
    for (var i = 0; i < f.length; i++) {
      try {
        f[i]();
      } catch (e) {}
    }
  }
  function ensureLib() {
    if (libState === 2) return;
    if (window.qrcode) {
      libReady();
      return;
    }
    if (libState === 1 || libState === 3) return;
    libState = 1;
    var s = document.createElement('script');
    s.src = 'lib/qrcode.js';
    s.async = true;
    s.onload = function () {
      try {
        if (window.qrcode && qrcode.stringToBytesFuncs)
          qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      } catch (e) {}
      if (window.qrcode) libReady();
      else {
        libState = 3;
        setHint('QR library could not be loaded.');
      }
    };
    s.onerror = function () {
      libState = 3;
      setHint('QR library could not be loaded.');
    };
    (document.head || document.documentElement).appendChild(s);
  }
  function onReady(fn) {
    if (libState === 2) {
      fn();
      return;
    }
    if (libState === 3) {
      setHint('QR library could not be loaded.');
      return;
    }
    pending.push(fn);
    ensureLib();
  }
  function watch(view, render) {
    if (!view) return;
    var mo = null,
      kicked = false;
    function kick() {
      if (kicked) return;
      kicked = true;
      if (mo) mo.disconnect();
      ensureLib();
      if (render) onReady(render);
    }
    view.addEventListener('pointerdown', kick, true);
    view.addEventListener('focusin', kick, true);
    if ('MutationObserver' in window) {
      mo = new MutationObserver(function () {
        if (!view.hidden) kick();
      });
      mo.observe(view, { attributes: true, attributeFilter: ['hidden'] });
    }
    if (!view.hidden) kick();
  }

  /* ---------- QR painting (crisp, quiet zone 4, EC M) ---------- */
  function paint(canvas, text, caption, minW, fitW) {
    var qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    var n = qr.getModuleCount(),
      tot = n + 8;
    var m = fitW ? Math.max(1, Math.floor(fitW / tot)) : Math.max(1, Math.ceil(minW / tot));
    var size = tot * m;
    var cap = (caption || '').slice(0, 40);
    var fs = 0,
      gap = 0,
      capH = 0,
      x = canvas.getContext('2d');
    if (cap) {
      gap = Math.max(4, Math.round(m * 1.5));
      fs = Math.max(10, Math.round(m * 3));
      x.font = '700 ' + fs + 'px "Atkinson Hyperlegible", system-ui, sans-serif';
      var maxW = size - Math.max(8, m * 2),
        w = x.measureText(cap).width;
      if (w > maxW) fs = Math.max(8, Math.floor((fs * maxW) / w));
      capH = gap + Math.ceil(fs * 1.35);
    }
    canvas.width = size;
    canvas.height = size + capH;
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, canvas.width, canvas.height);
    x.fillStyle = '#000';
    for (var r = 0; r < n; r++)
      for (var c = 0; c < n; c++) if (qr.isDark(r, c)) x.fillRect((c + 4) * m, (r + 4) * m, m, m);
    if (cap) {
      x.font = '700 ' + fs + 'px "Atkinson Hyperlegible", system-ui, sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'top';
      x.fillText(cap, size / 2, size + gap);
    }
    return n;
  }
  function blank(c) {
    var x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
  }
  function savePNG(canvas, name) {
    try {
      var a = document.createElement('a');
      a.download = name;
      if (canvas.toBlob) {
        canvas.toBlob(function (b) {
          if (!b) return;
          var u = URL.createObjectURL(b);
          a.href = u;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () {
            try {
              URL.revokeObjectURL(u);
            } catch (e) {}
          }, 4000);
        }, 'image/png');
      } else {
        a.href = canvas.toDataURL('image/png');
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      T('QR saved');
    } catch (e) {
      T('Could not save the QR');
    }
  }

  /* ---------- shared input builders ---------- */
  function inp(id: string, attrs?: Record<string, string>): HTMLInputElement {
    var i = document.createElement('input');
    i.id = id;
    i.type = 'text';
    for (var k in attrs) i.setAttribute(k, attrs[k]);
    return i;
  }
  function radio(name, val, label, on) {
    var l = el('label', 'pick sm');
    var r = document.createElement('input');
    r.type = 'radio';
    r.name = name;
    r.value = val;
    if (on) r.checked = true;
    l.appendChild(r);
    l.appendChild(el('b', null, label));
    return l;
  }
  function field(t, label, input) {
    var l = el('label', 'fn');
    if (t) l.setAttribute('data-t', t);
    l.appendChild(document.createTextNode(label));
    l.appendChild(input);
    return l;
  }

  /* ---------- 1. QR Maker in #mQR ---------- */
  var mQR = gid('mQR');
  var state = {
    t: 'link',
    link: '',
    wa: '',
    wam: '',
    ws: '',
    wp: '',
    sec: 'WPA',
    hid: false,
    tx: '',
    cap: '',
  };
  var KEY = 'synly-qr';
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      var sv = JSON.parse(raw);
      for (var k in state) if (k !== 'wp' && typeof sv[k] === typeof state[k]) state[k] = sv[k];
    }
  } catch (e) {}

  var qrc = null,
    tm = 0;
  if (mQR) {
    var lead = mQR.querySelector('.lead');
    if (lead)
      lead.textContent = 'Make a QR code or use your merchant DuitNow QR, enlarged to A5 on A4 paper.';

    var sec = el('section', 'qrm');
    sec.appendChild(el('h2', null, 'Make a QR code'));

    var seg = el('div', 'seg');
    seg.setAttribute('role', 'radiogroup');
    seg.setAttribute('aria-label', 'QR code type');
    [
      ['link', 'Link'],
      ['wa', 'WhatsApp'],
      ['wifi', 'Wi-Fi'],
      ['text', 'Text'],
    ].forEach(function (p) {
      seg.appendChild(radio('qrt', p[0], p[1], state.t === p[0]));
    });
    sec.appendChild(seg);

    var tx = el('div', 'tx');
    tx.style.marginTop = '12px';
    var iLink = inp('qrlnk', {
      inputmode: 'url',
      autocomplete: 'url',
      maxlength: '500',
      placeholder: 'e.g. synly.com.my',
    });
    var iWa = inp('qrwa', {
      inputmode: 'tel',
      autocomplete: 'tel',
      maxlength: '20',
      placeholder: 'e.g. 012-766 4819',
    });
    var iWaM = inp('qrwam', {
      autocomplete: 'off',
      maxlength: '300',
      placeholder: 'e.g. Hi, I want to print',
    });
    var iWs = inp('qrws', { autocomplete: 'off', maxlength: '32', placeholder: 'e.g. Synly_WiFi' });
    var iWp = inp('qrwp', { autocomplete: 'off', maxlength: '63', placeholder: 'Wi-Fi password' });
    iWp.type = 'password';
    var iTx = inp('qrtx', { autocomplete: 'off', maxlength: '700', placeholder: 'Any text' });
    var iCap = inp('qrcap', { autocomplete: 'off', maxlength: '40', placeholder: 'e.g. Scan to pay' });

    tx.appendChild(field('link', 'Link', iLink));
    tx.appendChild(field('wa', 'WhatsApp number', iWa));
    tx.appendChild(field('wa', 'Message (optional)', iWaM));
    tx.appendChild(field('wifi', 'Wi-Fi name (SSID)', iWs));
    tx.appendChild(field('wifi', 'Password', iWp));

    var wbox = el('div');
    wbox.setAttribute('data-t', 'wifi');
    var seg2 = el('div', 'seg');
    seg2.setAttribute('role', 'radiogroup');
    seg2.setAttribute('aria-label', 'Wi-Fi security');
    [
      ['WPA', 'WPA/WPA2'],
      ['WEP', 'WEP'],
      ['nopass', 'None'],
    ].forEach(function (p) {
      seg2.appendChild(radio('qrwe', p[0], p[1], state.sec === p[0]));
    });
    wbox.appendChild(seg2);
    var chip = el('label', 'chip');
    chip.style.marginTop = '10px';
    var iWh = document.createElement('input');
    iWh.type = 'checkbox';
    iWh.id = 'qrwh';
    iWh.checked = !!state.hid;
    chip.appendChild(iWh);
    chip.appendChild(document.createTextNode('Hidden network'));
    wbox.appendChild(chip);
    tx.appendChild(wbox);

    tx.appendChild(field('text', 'Text', iTx));
    tx.appendChild(field(null, 'Caption under the QR (optional)', iCap));
    sec.appendChild(tx);

    var box = el('div', 'qrbox');
    qrc = document.createElement('canvas');
    qrc.id = 'qrc';
    qrc.width = 240;
    qrc.height = 240;
    qrc.setAttribute('role', 'img');
    qrc.setAttribute('aria-label', 'QR code preview');
    box.appendChild(qrc);
    sec.appendChild(box);
    blank(qrc);

    qrh = el('p', 'hint');
    qrh.id = 'qrh';
    sec.appendChild(qrh);

    var row = el('div', 'row');
    var bUse = el('button', 'p', 'Use on A5 poster');
    var bSave = el('button', null, 'Save QR (PNG)');
    bUse.type = 'button';
    bSave.type = 'button';
    row.appendChild(bUse);
    row.appendChild(bSave);
    sec.appendChild(row);

    mQR.insertBefore(sec, mQR.querySelector('section'));

    function readState() {
      var r = sec.querySelector('input[name=qrt]:checked');
      state.t = r ? r.value : 'link';
      state.link = iLink.value;
      state.wa = iWa.value;
      state.wam = iWaM.value;
      state.ws = iWs.value;
      state.wp = iWp.value;
      state.tx = iTx.value;
      state.cap = iCap.value;
      var s2 = sec.querySelector('input[name=qrwe]:checked');
      state.sec = s2 ? s2.value : 'WPA';
      state.hid = iWh.checked;
    }
    function showType() {
      var all = tx.querySelectorAll('[data-t]');
      for (var i = 0; i < all.length; i++) all[i].hidden = all[i].getAttribute('data-t') !== state.t;
    }
    function persist() {
      try {
        var o = {};
        for (var k in state) if (k !== 'wp') o[k] = state[k]; // never store Wi-Fi password
        localStorage.setItem(KEY, JSON.stringify(o));
      } catch (e) {}
    }
    function buildText() {
      if (state.t === 'link') {
        var u = state.link.trim();
        if (!u) return '';
        if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
        return u;
      }
      if (state.t === 'wa') {
        var d = state.wa.replace(/[\s-]+/g, '').replace(/\D/g, '');
        if (!d) return '';
        if (d.slice(0, 2) === '00') d = d.slice(2);
        if (d.charAt(0) === '0') d = '60' + d.slice(1);
        var u2 = 'https://wa.me/' + d,
          msg = state.wam.trim();
        if (msg) u2 += '?text=' + encodeURIComponent(msg);
        return u2;
      }
      if (state.t === 'wifi') {
        if (!state.ws) return '';
        var esc = function (s) {
          return String(s).replace(/([\\;,:"])/g, '\\$1');
        };
        var out = 'WIFI:T:' + state.sec + ';S:' + esc(state.ws) + ';';
        if (state.sec !== 'nopass') out += 'P:' + esc(state.wp) + ';';
        if (state.hid) out += 'H:true;';
        return out + ';';
      }
      return state.tx;
    }
    function renderPreview() {
      var text = buildText();
      if (!text) {
        blank(qrc);
        setHint('');
        return;
      }
      onReady(function () {
        try {
          var n = paint(qrc, text, state.cap, 0, 288);
          setHint(bytes(text) + ' bytes · QR version ' + (n - 17) / 4 + ' · error correction M');
        } catch (e) {
          blank(qrc);
          setHint('Too long for one QR');
        }
      });
    }
    function queue() {
      readState();
      showType();
      persist();
      clearTimeout(tm);
      tm = window.setTimeout(renderPreview, 150);
    }
    function hiRes() {
      var text = buildText();
      if (!text) {
        T('Type something first');
        return null;
      }
      if (libState !== 2) {
        ensureLib();
        T('QR library is loading — try again in a moment');
        return null;
      }
      var c = document.createElement('canvas');
      try {
        paint(c, text, state.cap, 1600, 0);
      } catch (e) {
        T('Too long for one QR');
        return null;
      }
      return c;
    }

    iLink.value = state.link;
    iWa.value = state.wa;
    iWaM.value = state.wam;
    iWs.value = state.ws;
    iTx.value = state.tx;
    iCap.value = state.cap;
    showType();
    sec.addEventListener('input', queue);
    sec.addEventListener('change', queue);

    bUse.addEventListener('click', function () {
      var c = hiRes();
      if (!c) return;
      try {
        app.qimg = c;
        app.qsrc = { img: c, st: { x: 0, y: 0, w: c.width, h: c.height } };
        qpaint();
      } catch (e) {}
      var qg = gid('qg');
      if (qg && qg.scrollIntoView) qg.scrollIntoView({ behavior: 'smooth', block: 'center' });
      T('QR added to the poster');
    });
    bSave.addEventListener('click', function () {
      var c = hiRes();
      if (c) savePNG(c, 'synly-qr.png');
    });

    watch(mQR, renderPreview);
  }

  /* ---------- 2. Get this app in #vAbout ---------- */
  var vA = gid('vAbout');
  if (vA && /^https?:$/.test(location.protocol)) {
    var url = location.origin + location.pathname;
    var asec = el('section', 'appqr');
    asec.appendChild(el('h2', null, 'Get this app'));
    var abox = el('div', 'qrbox');
    var acv = document.createElement('canvas');
    acv.width = 240;
    acv.height = 240;
    acv.setAttribute('role', 'img');
    acv.setAttribute('aria-label', 'QR code linking to this app');
    abox.appendChild(acv);
    asec.appendChild(abox);
    blank(acv);
    asec.appendChild(el('p', 'hint', 'Open in Chrome, then Add to Home screen.'));
    var arow = el('div', 'row');
    var bShare = el('button', 'p', 'Share app');
    var bSave2 = el('button', null, 'Save QR');
    bShare.type = 'button';
    bSave2.type = 'button';
    arow.appendChild(bShare);
    arow.appendChild(bSave2);
    asec.appendChild(arow);
    vA.appendChild(asec);

    function renderApp() {
      try {
        paint(acv, url, 'Scan to get Synly PS', 0, 288);
      } catch (e) {}
    }
    function copyLink() {
      var done = function () {
        T('Link copied');
      };
      function legacy() {
        try {
          var ta = document.createElement('textarea');
          ta.value = url;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          done();
        } catch (e) {
          T('Could not copy the link');
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(url).then(done, legacy);
      else legacy();
    }
    bShare.addEventListener('click', function () {
      if (navigator.share) {
        try {
          navigator.share({ title: 'Synly Printing Services', url: url }).then(null, function (err) {
            if (!err || err.name !== 'AbortError') copyLink();
          });
        } catch (e) {
          copyLink();
        }
      } else copyLink();
    });
    bSave2.addEventListener('click', function () {
      if (libState !== 2) {
        ensureLib();
        T('QR library is loading — try again in a moment');
        return;
      }
      var c = document.createElement('canvas');
      try {
        paint(c, url, 'Scan to get Synly PS', 1600, 0);
      } catch (e) {
        T('Could not make the QR');
        return;
      }
      savePNG(c, 'synly-app-qr.png');
    });

    watch(vA, renderApp);
  }
}
