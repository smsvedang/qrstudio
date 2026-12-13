const CFG = window.QR_STUDIO_CONFIG || {};
const S = {
  workerUrl: ls('qs_wurl') || CFG.defaultWorkerUrl || '',
  sheetId:   ls('qs_sid')  || '',
  org:       ls('qs_org')  || '',
  curType:   'url',
  curId:     '',
  curContent:'',
  ecc:       'M',
  history:   JSON.parse(ls('qs_hist') || '[]'),
};
const LOGO = { img: null, pos: 'mc' };
let camStream = null;
let camRaf = 0;

const TYPES = {
  url:{
    label:'URL / Link', icon:'🔗', tracked:true,
    fields:`<div class="fl">
      <div class="fg">
        <label>URL *</label>
        <input id="f-url" type="url" placeholder="https://example.com/offer" style="margin-top:4px" oninput="clearShortened()">
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" type="button" onclick="shortenUrl()" id="shorten-btn">Shorten URL</button>
        <span id="shorten-status" class="hint"></span>
      </div>
      <div id="shorten-result" style="display:none" class="card">
        <div class="ch">Shortened URL</div>
        <div class="mono-box"><span id="shorten-url-val" class="u"></span><button class="cbtn" onclick="copyEl('shorten-url-val')">Copy</button></div>
        <div style="display:flex;gap:7px;flex-wrap:wrap">
          <button class="btn btn-cyan btn-sm" onclick="useShortened()">Use as QR URL</button>
          <button class="btn btn-ghost btn-sm" onclick="clearShortened()">Dismiss</button>
        </div>
      </div>
    </div>`,
    build(){ const u=v('f-url').trim(); if(!u) return err('Enter a URL'); try{new URL(u)}catch{return err('Use a full URL starting with https://')} return u; }
  },
  text:{
    label:'Plain Text', icon:'📝', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>Text *</label><textarea id="f-txt" rows="4" placeholder="Serial number, notes, instructions…" style="margin-top:4px"></textarea></div></div>`,
    build(){ const t=v('f-txt').trim(); if(!t) return err('Enter text'); return t; }
  },
  wifi:{
    label:'WiFi', icon:'📶', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>Network name (SSID) *</label><input id="f-ssid" placeholder="MyWiFi" style="margin-top:4px"></div><div class="fg"><label>Password</label><input id="f-wpass" placeholder="Leave blank if open" style="margin-top:4px"></div><div class="fg"><label>Security</label><select id="f-wsec" style="margin-top:4px"><option>WPA</option><option>WEP</option><option>nopass</option></select></div><div style="display:flex;gap:8px;align-items:center;margin-top:4px"><input type="checkbox" id="f-whid" style="width:auto;margin:0"><label style="text-transform:none;letter-spacing:0;font-size:13px">Hidden network</label></div></div>`,
    build(){ const s=v('f-ssid').trim(); if(!s) return err('Enter the network name'); const p=v('f-wpass'),sec=v('f-wsec'),h=document.getElementById('f-whid').checked?'true':'false'; return `WIFI:T:${sec};S:${s};P:${p};H:${h};;`; }
  },
  vcard:{
    label:'Contact', icon:'👤', tracked:false,
    fields:`<div class="fl"><div class="fg row"><div class="fg"><label>First name</label><input id="f-fn" placeholder="Alex" style="margin-top:4px"></div><div class="fg"><label>Last name</label><input id="f-ln" placeholder="Rivera" style="margin-top:4px"></div></div><div class="fg"><label>Phone</label><input id="f-tel" placeholder="+1 555 0100" style="margin-top:4px"></div><div class="fg"><label>Email</label><input id="f-em" type="email" placeholder="alex@example.com" style="margin-top:4px"></div><div class="fg"><label>Company</label><input id="f-org" placeholder="Acme Inc." style="margin-top:4px"></div><div class="fg"><label>Website</label><input id="f-web" placeholder="https://example.com" style="margin-top:4px"></div></div>`,
    build(){ const fn=v('f-fn'),ln=v('f-ln'); if(!fn&&!ln) return err('Enter a name'); const tel=v('f-tel'),em=v('f-em'),org=v('f-org'),web=v('f-web'); return `BEGIN:VCARD\nVERSION:3.0\nN:${ln};${fn};;;\nFN:${fn} ${ln}\n${tel?'TEL:'+tel+'\n':''}${em?'EMAIL:'+em+'\n':''}${org?'ORG:'+org+'\n':''}${web?'URL:'+web+'\n':''}END:VCARD`; }
  },
  email:{
    label:'Email', icon:'📧', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>To *</label><input id="f-eto" type="email" placeholder="recipient@example.com" style="margin-top:4px"></div><div class="fg"><label>Subject</label><input id="f-esub" placeholder="Hello" style="margin-top:4px"></div><div class="fg"><label>Body</label><textarea id="f-ebody" rows="3" placeholder="Message…" style="margin-top:4px"></textarea></div></div>`,
    build(){ const to=v('f-eto').trim(); if(!to) return err('Enter an email'); return `mailto:${to}?subject=${encodeURIComponent(v('f-esub'))}&body=${encodeURIComponent(v('f-ebody'))}`; }
  },
  sms:{
    label:'SMS', icon:'💬', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>Phone *</label><input id="f-stel" placeholder="+1 555 0100" style="margin-top:4px"></div><div class="fg"><label>Message</label><textarea id="f-smsg" rows="3" style="margin-top:4px"></textarea></div></div>`,
    build(){ const t=v('f-stel').trim().replace(/\s+/g,''); if(!t) return err('Enter a phone number'); return `sms:${t}${v('f-smsg')?'?body='+encodeURIComponent(v('f-smsg')):''}`; }
  },
  phone:{
    label:'Phone', icon:'📞', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>Phone number *</label><input id="f-phone" placeholder="+1 555 0100" style="margin-top:4px"></div></div>`,
    build(){ const t=v('f-phone').trim().replace(/\s+/g,''); if(!t) return err('Enter a phone number'); return 'tel:'+t; }
  },
  wa:{
    label:'WhatsApp', icon:'💚', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>WhatsApp number * (country code, no +)</label><input id="f-wa" placeholder="919876543210" style="margin-top:4px"></div><div class="fg"><label>Pre-filled message</label><textarea id="f-wamsg" rows="3" style="margin-top:4px"></textarea></div></div>`,
    build(){ const n=v('f-wa').trim().replace(/[^0-9]/g,''); if(!n) return err('Enter a number'); return `https://wa.me/${n}${v('f-wamsg')?'?text='+encodeURIComponent(v('f-wamsg')):''}`; }
  },
  upi:{
    label:'UPI Pay', icon:'💳', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>UPI ID *</label><input id="f-upi" placeholder="name@upi" style="margin-top:4px"></div><div class="fg"><label>Payee name</label><input id="f-uname" placeholder="Store name" style="margin-top:4px"></div><div class="fg row"><div class="fg"><label>Amount</label><input id="f-uamt" type="number" min="0" step="0.01" placeholder="0.00" style="margin-top:4px"></div><div class="fg"><label>Note</label><input id="f-unote" placeholder="Payment for…" style="margin-top:4px"></div></div></div>`,
    build(){ const id=v('f-upi').trim(); if(!id) return err('Enter a UPI ID'); let u=`upi://pay?pa=${encodeURIComponent(id)}`; if(v('f-uname'))u+=`&pn=${encodeURIComponent(v('f-uname'))}`; if(v('f-uamt'))u+=`&am=${v('f-uamt')}`; if(v('f-unote'))u+=`&tn=${encodeURIComponent(v('f-unote'))}`; return u+'&cu=INR'; }
  },
  location:{
    label:'Location', icon:'📍', tracked:false,
    fields:`<div class="fl"><div class="fg row"><div class="fg"><label>Latitude *</label><input id="f-lat" type="number" step="any" placeholder="40.7128" style="margin-top:4px"></div><div class="fg"><label>Longitude *</label><input id="f-lon" type="number" step="any" placeholder="-74.0060" style="margin-top:4px"></div></div><div class="fg"><label>Place name</label><input id="f-place" placeholder="Store or venue" style="margin-top:4px"></div><button class="btn btn-ghost btn-sm" type="button" onclick="getMyLoc()" style="align-self:flex-start;margin-top:5px">Use my location</button></div>`,
    build(){ const la=v('f-lat'),lo=v('f-lon'); if(!la||!lo) return err('Enter latitude and longitude'); return `https://maps.google.com/maps?q=${la},${lo}${v('f-place')?'('+encodeURIComponent(v('f-place'))+')':''}`; }
  },
  event:{
    label:'Event', icon:'📅', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>Event title *</label><input id="f-et" placeholder="Community meetup" style="margin-top:4px"></div><div class="fg row"><div class="fg"><label>Start</label><input id="f-es" type="datetime-local" style="margin-top:4px"></div><div class="fg"><label>End</label><input id="f-ee" type="datetime-local" style="margin-top:4px"></div></div><div class="fg"><label>Location</label><input id="f-eloc" placeholder="City, address" style="margin-top:4px"></div><div class="fg"><label>Description</label><textarea id="f-edesc" rows="3" style="margin-top:4px"></textarea></div></div>`,
    build(){ const t=v('f-et').trim(); if(!t) return err('Enter a title'); const fmt=d=>d?d.replace(/[-:T]/g,'').replace(/\..*/,'')+'Z':''; return `BEGIN:VEVENT\nSUMMARY:${t}\n${fmt(v('f-es'))?'DTSTART:'+fmt(v('f-es'))+'\n':''}${fmt(v('f-ee'))?'DTEND:'+fmt(v('f-ee'))+'\n':''}${v('f-eloc')?'LOCATION:'+v('f-eloc')+'\n':''}${v('f-edesc')?'DESCRIPTION:'+v('f-edesc')+'\n':''}END:VEVENT`; }
  },
  number:{
    label:'Number', icon:'🔢', tracked:false,
    fields:`<div class="fl"><div class="fg"><label>Number *</label><input id="f-num" type="text" inputmode="numeric" placeholder="12345678" style="margin-top:4px;font-family:var(--mono);font-size:16px"></div><div class="fg"><label>Label (optional)</label><input id="f-numlbl" placeholder="Order ID, batch no…" style="margin-top:4px"></div></div>`,
    build(){ const n=v('f-num').trim(); if(!n) return err('Enter a number'); return v('f-numlbl')?v('f-numlbl')+': '+n:n; }
  },
};

const PAGE_META = {
  home:       {t:'QR Studio',            s:'Open-source QR generator with optional scan analytics'},
  create:     {t:'Create QR code',       s:'Choose a type, style it, generate'},
  history:    {t:'History',              s:'Saved locally in this browser'},
  tracked:    {t:'Tracked QRs',          s:'Live destinations and scan logs'},
  setup:      {t:'Tracking setup',       s:'Google Sheets + Cloudflare Worker'},
  bulk:       {t:'Bulk generator',       s:'Many codes from a list'},
  scanner:    {t:'Scanner',              s:'Camera or image decode'},
  guide:      {t:'User guide',           s:'How to use every feature'},
  host:       {t:'Self-host',            s:'Run QR Studio on your own domain'},
  codepage:   {t:'Apps Script',          s:'Google Sheets backend'},
  workerpage: {t:'Worker',               s:'Redirect engine'},
};

function applyTheme(theme) {
  const t = theme || ls('qs_theme') || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.setAttribute('data-theme', t);
  lsSet('qs_theme', t);
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.toggle('on', b.dataset.theme === t));
}

function setTheme(t) { applyTheme(t); }

function injectAnalytics() {
  const id = CFG.analyticsId;
  if (!id) return;
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag(){ dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', id);
}

window.onload = () => {
  applyTheme();
  injectAnalytics();
  loadSetupFields();
  if (S.workerUrl && !S.workerUrl.startsWith('http')) {
    S.workerUrl = 'https://' + S.workerUrl;
    lsSet('qs_wurl', S.workerUrl);
    const el = document.getElementById('s-url');
    if (el) el.value = S.workerUrl;
  }
  updateConnUI();
  setType('url', document.querySelector('.tb'));
  renderHistory();
  updateTC();
  if (!S.workerUrl) {
    const w = document.getElementById('setup-warn');
    if (w) w.style.display = 'block';
  }
  loadRemoteCode();
  const page = (location.hash.replace('#','').replace(/^\//,'')) || 'home';
  go(page, document.querySelector(`[data-nav="${page}"]`), true);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
};

window.addEventListener('hashchange', () => {
  const page = location.hash.replace('#','').replace(/^\//,'') || 'home';
  go(page, document.querySelector(`[data-nav="${page}"]`), true);
});

async function loadRemoteCode() {
  const pairs = [
    ['apps-script/Code.gs', 'code-gs-display', 'code-gs-data'],
    ['worker/worker.js', 'worker-js-display', 'worker-js-data'],
  ];
  for (const [path, displayId, fallbackId] of pairs) {
    const display = document.getElementById(displayId);
    if (!display) continue;
    try {
      const r = await fetch(path);
      if (!r.ok) throw new Error('missing');
      display.textContent = await r.text();
    } catch {
      const fb = document.getElementById(fallbackId);
      if (fb) display.textContent = fb.textContent;
    }
  }
}

function toggleRail(open) {
  const rail = document.querySelector('.rail');
  const backdrop = document.getElementById('backdrop');
  const should = open ?? !rail.classList.contains('open');
  rail.classList.toggle('open', should);
  backdrop.classList.toggle('on', should);
}

function go(page, btn, fromHash) {
  if (!PAGE_META[page]) page = 'home';
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nb').forEach(b => b.classList.remove('on'));
  document.querySelectorAll('.bn').forEach(b => b.classList.remove('on'));
  const el = document.getElementById('p-' + page);
  if (el) el.classList.add('active');
  document.querySelectorAll(`[data-nav="${page}"]`).forEach(b => b.classList.add('on'));
  if (btn) btn.classList.add('on');
  const meta = PAGE_META[page];
  document.getElementById('tb-t').textContent = meta.t;
  document.getElementById('tb-s').textContent = meta.s;
  if (!fromHash) history.replaceState(null, '', '#' + page);
  if (page === 'history')  renderHistory();
  if (page === 'tracked')  loadTracked();
  if (page !== 'scanner') stopCamera();
  toggleRail(false);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setType(type, btn) {
  S.curType = type;
  document.querySelectorAll('.tb').forEach(b => b.classList.remove('on'));
  if (btn) btn.classList.add('on');
  const t = TYPES[type];
  document.getElementById('form-title').textContent = t.icon + ' ' + t.label;
  document.getElementById('type-form').innerHTML = t.fields;
  document.getElementById('qr-out').style.display = 'none';
}

function doGenerate() {
  const t = TYPES[S.curType];
  const content = t.build();
  if (!content) return;

  const size  = parseInt(document.getElementById('qr-size').value);
  const fg    = document.getElementById('fg-c').value;
  const bg    = document.getElementById('bg-c').value;
  const label = document.getElementById('qr-lbl').value.trim();
  const camp  = document.getElementById('qr-camp').value.trim();

  let qrText = content, tracked = false, trackId = '', trackUrl = '';

  if (t.tracked && S.workerUrl) {
    trackId  = rndId();
    trackUrl = S.workerUrl.replace(/\/+$/, '') + '/r/' + encodeURIComponent(trackId);
    qrText   = trackUrl;
    tracked  = true;
  }
  S.curId = trackId;
  S.curContent = content;

  document.getElementById('qr-canvas').innerHTML = '';
  new QRCode(document.getElementById('qr-canvas'), {
    text: qrText, width: Math.min(size, 300), height: Math.min(size, 300),
    colorDark: fg, colorLight: bg, correctLevel: QRCode.CorrectLevel[S.ecc]
  });

  document.getElementById('r-content').textContent = content.length > 100 ? content.slice(0, 100) + '…' : content;
  const tw = document.getElementById('r-track-wrap');
  if (tracked) { tw.style.display = 'block'; document.getElementById('r-turl').textContent = trackUrl; }
  else tw.style.display = 'none';
  document.getElementById('r-saved').textContent = '';
  document.getElementById('r-tags').innerHTML =
    `<span class="tag">${t.icon} ${t.label}</span>` +
    (camp ? `<span class="tag">${esc(camp)}</span>` : '') +
    (tracked ? '<span class="tag" style="color:var(--green)">Tracked</span>' : '');
  document.getElementById('qr-out').style.display = 'block';

  saveHist({ id: trackId || rndId(), type: S.curType, typeLabel: t.label, content,
    label: label || t.label, camp, tracked, trackUrl: tracked ? trackUrl : '', fg, bg, size, ts: Date.now() });

  if (tracked) {
    apiPost({ action: 'create', id: trackId, url: content, label: label || '', campaign: camp || '' })
      .then(d => {
        if (d && d.success) {
          document.getElementById('r-saved').textContent = 'Saved to Google Sheets';
          toast('QR created and tracked', 'ok');
          updateTC();
        } else {
          document.getElementById('r-saved').textContent = 'Save failed — check Worker URL in Setup';
          toast('Save failed — open Setup', 'err');
        }
      })
      .catch(e => {
        document.getElementById('r-saved').textContent = 'Network error: ' + e.message;
        toast('Save failed: ' + e.message, 'err');
      });
  } else {
    toast('QR generated', 'ok');
  }

  document.getElementById('qr-out').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  setTimeout(refreshLogoOverlay, 150);
}

function resetCreate() {
  document.getElementById('qr-out').style.display = 'none';
  document.querySelectorAll('#type-form input,#type-form textarea,#type-form select').forEach(el => { if (el.type !== 'checkbox') el.value = ''; });
  document.getElementById('qr-lbl').value = '';
}

function getCanvas(size) {
  const src = document.querySelector('#qr-canvas canvas');
  if (!src) return null;
  const pad = Math.round(size * 0.06);
  const total = size + pad * 2;
  const bg = document.getElementById('bg-c').value || '#ffffff';
  const cv = document.createElement('canvas');
  cv.width = cv.height = total;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, total, total);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, pad, pad, size, size);
  if (LOGO.img) drawLogo(ctx, total);
  return cv;
}

function dlPNG() {
  const size = parseInt(document.getElementById('qr-size').value);
  const cv = getCanvas(size);
  if (!cv) return toast('Generate a QR first', 'err');
  dl(cv.toDataURL('image/png'), `qr-${S.curType}-${Date.now()}.png`);
}

function dlSVG() {
  const size = parseInt(document.getElementById('qr-size').value);
  const cv = getCanvas(size);
  if (!cv) return toast('Generate a QR first', 'err');
  const d = cv.toDataURL('image/png');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><image href="${d}" width="${size}" height="${size}"/></svg>`;
  const blob = new Blob([svg], {type:'image/svg+xml'});
  dl(URL.createObjectURL(blob), `qr-${S.curType}-${Date.now()}.svg`);
}

function dlHiRes() {
  const size = parseInt(document.getElementById('qr-size').value);
  const cv = getCanvas(size);
  if (!cv) return toast('Generate a QR first', 'err');
  dl(cv.toDataURL('image/png'), `qr-hires-${size}px-${Date.now()}.png`);
  toast(`${size}px PNG downloaded`, 'ok');
}

function dl(href, name) {
  const a = document.createElement('a');
  a.href = href; a.download = name; a.click();
}

function handleLogoDrop(e) {
  e.preventDefault();
  document.getElementById('logo-drop').classList.remove('drag');
  if (e.dataTransfer.files[0]) handleLogoFile(e.dataTransfer.files[0]);
}

function handleLogoFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      LOGO.img = img;
      document.getElementById('logo-prev-img').src = ev.target.result;
      document.getElementById('logo-prev-name').textContent = file.name;
      document.getElementById('logo-prev-wrap').style.display = 'block';
      document.getElementById('logo-empty').style.display = 'none';
      document.getElementById('logo-drop').classList.add('has');
      document.getElementById('logo-controls').style.display = 'block';
      refreshLogoOverlay();
      toast('Logo loaded', 'ok');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function removeLogo() {
  LOGO.img = null;
  document.getElementById('logo-prev-wrap').style.display = 'none';
  document.getElementById('logo-empty').style.display = 'block';
  document.getElementById('logo-drop').classList.remove('has');
  document.getElementById('logo-controls').style.display = 'none';
  document.getElementById('logo-file').value = '';
  const old = document.getElementById('logo-overlay');
  if (old) old.remove();
  toast('Logo removed');
}

function setLP(pos, btn) {
  LOGO.pos = pos;
  document.querySelectorAll('.lp').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
  refreshLogoOverlay();
}

function drawLogo(ctx, size) {
  if (!LOGO.img) return;
  const pct = parseInt(document.getElementById('logo-sz').value) / 100;
  const lw = Math.round(size * pct);
  const lh = Math.round(lw * LOGO.img.height / LOGO.img.width);
  const pad = Math.round(size * 0.025);
  const pos = {
    tl:{x:pad,y:pad}, tc:{x:(size-lw)/2,y:pad}, tr:{x:size-lw-pad,y:pad},
    ml:{x:pad,y:(size-lh)/2}, mc:{x:(size-lw)/2,y:(size-lh)/2}, mr:{x:size-lw-pad,y:(size-lh)/2},
    bl:{x:pad,y:size-lh-pad}, bc:{x:(size-lw)/2,y:size-lh-pad}, br:{x:size-lw-pad,y:size-lh-pad}
  };
  const {x,y} = pos[LOGO.pos] || pos.mc;
  if (document.getElementById('logo-bg').checked) {
    const bp = Math.round(size * 0.018), r = Math.round(size * 0.012);
    const rx = x-bp, ry = y-bp, rw = lw+bp*2, rh = lh+bp*2;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(rx+r, ry);
    ctx.lineTo(rx+rw-r, ry); ctx.arcTo(rx+rw, ry, rx+rw, ry+r, r);
    ctx.lineTo(rx+rw, ry+rh-r); ctx.arcTo(rx+rw, ry+rh, rx+rw-r, ry+rh, r);
    ctx.lineTo(rx+r, ry+rh); ctx.arcTo(rx, ry+rh, rx, ry+rh-r, r);
    ctx.lineTo(rx, ry+r); ctx.arcTo(rx, ry, rx+r, ry, r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(LOGO.img, x, y, lw, lh);
}

function refreshLogoOverlay() {
  const old = document.getElementById('logo-overlay');
  if (old) old.remove();
  const qrBox = document.getElementById('qr-box');
  const src = qrBox.querySelector('canvas');
  if (!src || !LOGO.img) return;
  const sz = src.offsetWidth || src.width;
  const ov = document.createElement('canvas');
  ov.id = 'logo-overlay';
  ov.width = ov.height = sz;
  ov.style.cssText = `position:absolute;top:12px;left:12px;pointer-events:none;border-radius:4px`;
  drawLogo(ov.getContext('2d'), sz);
  qrBox.appendChild(ov);
}

function syncC(side) { document.getElementById(side+'-h').value = document.getElementById(side+'-c').value; }
function syncH(side) { const val = document.getElementById(side+'-h').value; if(/^#[0-9a-fA-F]{6}$/.test(val)) document.getElementById(side+'-c').value = val; }
function setECC(lv, btn) { S.ecc = lv; document.querySelectorAll('.eb').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }
function setPreset(fg, bg) {
  document.getElementById('fg-c').value = fg; document.getElementById('fg-h').value = fg;
  document.getElementById('bg-c').value = bg; document.getElementById('bg-h').value = bg;
}
function getMyLoc() {
  if (!navigator.geolocation) return toast('Geolocation is not available', 'err');
  navigator.geolocation.getCurrentPosition(p => {
    document.getElementById('f-lat').value = p.coords.latitude.toFixed(6);
    document.getElementById('f-lon').value = p.coords.longitude.toFixed(6);
    toast('Location captured', 'ok');
  }, () => toast('Location denied', 'err'));
}

async function shortenUrl() {
  const input = document.getElementById('f-url');
  if (!input) return;
  const url = input.value.trim();
  if (!url) return toast('Enter a URL first', 'err');
  try { new URL(url); } catch { return toast('Enter a valid URL', 'err'); }
  if (!S.workerUrl) return toast('Add a Worker URL in Setup first', 'err');

  const btn = document.getElementById('shorten-btn');
  const status = document.getElementById('shorten-status');
  btn.disabled = true;
  btn.textContent = 'Shortening…';
  status.textContent = '';
  document.getElementById('shorten-result').style.display = 'none';

  try {
    const base = S.workerUrl.replace(/\/+$/, '');
    const id = rndId();
    const label = document.getElementById('qr-lbl')?.value?.trim() || 'Short Link';
    await apiPost({ action: 'create', id, url, label, campaign: 'shortener' });
    const short = `${base}/r/${id}`;
    document.getElementById('shorten-url-val').textContent = short;
    document.getElementById('shorten-result').style.display = 'block';
    toast('Short link ready', 'ok');
  } catch (e) {
    status.textContent = 'Failed: ' + e.message;
    toast('Shortening failed: ' + e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Shorten URL';
  }
}

function useShortened() {
  const short = document.getElementById('shorten-url-val')?.textContent?.trim();
  if (!short) return;
  const input = document.getElementById('f-url');
  if (input) { input.value = short; input.dispatchEvent(new Event('input')); }
  document.getElementById('shorten-result').style.display = 'none';
  toast('Using shortened URL', 'ok');
}

function clearShortened() {
  const r = document.getElementById('shorten-result');
  if (r) r.style.display = 'none';
  const s = document.getElementById('shorten-status');
  if (s) s.textContent = '';
}

function saveHist(item) {
  S.history.unshift(item);
  if (S.history.length > 50) S.history = S.history.slice(0, 50);
  lsSet('qs_hist', JSON.stringify(S.history));
}

function renderHistory(items) {
  items = items || S.history;
  const b = document.getElementById('hist-body');
  if (!items.length) { b.innerHTML = '<div class="empty">No QR codes yet. Create one to get started.</div>'; return; }
  b.innerHTML = items.map(h => {
    const qrText = h.tracked && h.trackUrl ? h.trackUrl : h.content;
    const thumbUrl = `https://api.qrserver.com/v1/create-qr-code/?size=50x50&color=${(h.fg||'#000').replace('#','')}&bgcolor=${(h.bg||'#fff').replace('#','')}&data=${encodeURIComponent(qrText)}`;
    return `<div class="hi">
      <div class="hi-thumb"><img src="${thumbUrl}" loading="lazy" alt=""></div>
      <div class="hi-info">
        <div class="hi-lbl">${esc(h.label || h.type)}</div>
        <div class="hi-type">${TYPES[h.type]?.icon||''} ${esc(h.typeLabel||h.type)} ${h.camp?`<span class="bdg bp">${esc(h.camp)}</span>`:''} ${h.tracked?'<span class="bdg bg">tracked</span>':''}</div>
        <div class="hi-val">${esc(h.content.length>60?h.content.slice(0,60)+'…':h.content)}</div>
      </div>
      <div class="hi-acts">
        <button class="btn btn-ghost btn-xs" onclick="reDownload('${esc(qrText)}','${h.fg}','${h.bg}',${h.size||300})">Download</button>
        ${h.tracked?`<button class="btn btn-ghost btn-xs" onclick="openStats('${esc(h.id)}','${esc(h.label||h.id)}')">Stats</button>`:''}
        ${h.tracked?`<button class="btn btn-ghost btn-xs" onclick="openEdit('${esc(h.id)}','${esc(h.content)}','${esc(h.label||'')}')">Edit</button>`:''}
      </div>
    </div>`;
  }).join('');
}

function filterHistory() {
  const q = document.getElementById('hist-search').value.toLowerCase();
  renderHistory(q ? S.history.filter(h => (h.label+h.content+h.type+(h.camp||'')).toLowerCase().includes(q)) : S.history);
}

function clearHistory() {
  if (!confirm('Clear all local history?')) return;
  S.history = []; lsSet('qs_hist', '[]'); renderHistory();
}

function reDownload(qrText, fg, bg, size) {
  const tmp = document.createElement('div');
  tmp.style.cssText = 'position:absolute;left:-9999px;top:0';
  document.body.appendChild(tmp);
  new QRCode(tmp, { text: qrText, width: size, height: size, colorDark: fg, colorLight: bg, correctLevel: QRCode.CorrectLevel.M });
  setTimeout(() => {
    const src = tmp.querySelector('canvas');
    if (src) {
      const pad = Math.round(size * 0.06), total = size + pad * 2;
      const out = document.createElement('canvas'); out.width = out.height = total;
      const ctx = out.getContext('2d');
      ctx.fillStyle = bg || '#ffffff'; ctx.fillRect(0, 0, total, total);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(src, pad, pad, size, size);
      dl(out.toDataURL('image/png'), `qr-${Date.now()}.png`);
    }
    document.body.removeChild(tmp);
  }, 300);
}

async function loadTracked() {
  const b = document.getElementById('tracked-body');
  if (!S.workerUrl) { b.innerHTML = '<div class="empty">Add a Worker URL in Setup to list tracked codes.</div>'; return; }
  b.innerHTML = '<div class="loading">Loading…</div>';
  try {
    const d = await apiPost({ action: 'list' });
    const qrs = d.qrs || [];
    updateTC(qrs.length);
    if (!qrs.length) { b.innerHTML = '<div class="empty">No tracked QR codes yet.</div>'; return; }
    b.innerHTML = qrs.map(q => `
      <div class="hi">
        <div class="hi-thumb"><img src="https://api.qrserver.com/v1/create-qr-code/?size=50x50&data=${encodeURIComponent(S.workerUrl.replace(/\/+$/,'')+'/r/'+q.id)}" loading="lazy" alt=""></div>
        <div class="hi-info">
          <div class="hi-lbl">${esc(q.label||q.id)}</div>
          <div class="hi-type">URL ${q.campaign?`<span class="bdg bp">${esc(q.campaign)}</span>`:''} ${q.scanCount!=null?`<span class="bdg bb">${esc(String(q.scanCount))} scans</span>`:''}</div>
          <div class="hi-val">${esc(q.url)}</div>
        </div>
        <div class="hi-acts">
          <button class="btn btn-ghost btn-xs" onclick="openStats('${esc(q.id)}','${esc(q.label||q.id)}')">Stats</button>
          <button class="btn btn-ghost btn-xs" onclick="openEdit('${esc(q.id)}','${esc(q.url)}','${esc(q.label||'')}')">Edit</button>
        </div>
      </div>`).join('');
  } catch(e) { b.innerHTML = `<div class="empty" style="color:var(--red)">Error: ${esc(e.message)}</div>`; }
}

function updateTC(n) {
  if (n === undefined) n = S.history.filter(h => h.tracked).length;
  document.querySelectorAll('#tc, #tc-m').forEach(el => { if (el) el.textContent = n; });
}

async function openStats(id, label) {
  document.getElementById('sm-t').textContent = label;
  document.getElementById('sm-s').textContent = 'ID: ' + id;
  document.getElementById('sm-body').innerHTML = '<div class="loading">Loading…</div>';
  openModal('stats-ov');
  try {
    const d = await apiPost({ action: 'getStats', id });
    const rows = d.stats?.rows || [], total = d.stats?.total || 0;
    const devs={}, oss={}, brs={}, ctrs={};
    rows.forEach(r => { cnt(devs,r.device||'?'); cnt(oss,r.os||'?'); cnt(brs,r.browser||'?'); if(r.country) cnt(ctrs,r.country); });

    let html = `<div class="srow">
      <div class="sc"><div class="sc-n" style="color:var(--accent)">${total}</div><div class="sc-l">Total scans</div></div>
      <div class="sc"><div class="sc-n" style="color:var(--green)">${devs['mobile']||0}</div><div class="sc-l">Mobile</div></div>
      <div class="sc"><div class="sc-n" style="color:var(--amber)">${Object.keys(ctrs).length}</div><div class="sc-l">Countries</div></div>
    </div>`;

    if(Object.keys(devs).length) html += `<div class="ch">Device</div><div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:12px">${topN(devs,5).map(([n,c])=>`<span class="bdg bb">${esc(n)}: ${c}</span>`).join('')}</div>`;
    if(Object.keys(ctrs).length) html += `<div class="ch">Countries</div><div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:12px">${topN(ctrs,6).map(([n,c])=>`<span class="bdg bg">${esc(n)}: ${c}</span>`).join('')}</div>`;
    if(Object.keys(brs).length) html += `<div class="ch">Browser</div><div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:12px">${topN(brs,5).map(([n,c])=>`<span class="bdg bp">${esc(n)}: ${c}</span>`).join('')}</div>`;

    if (rows.length) {
      html += `<div class="ch">Recent scans</div>
      <div style="overflow-x:auto"><table>
        <thead><tr><th>Time</th><th>Device</th><th>OS</th><th>Browser</th><th>Location</th></tr></thead>
        <tbody>${rows.slice(0,20).map(r=>`<tr>
          <td style="font-family:var(--mono);font-size:11px;white-space:nowrap">${esc(r.timestamp)}</td>
          <td><span class="bdg ${r.device==='mobile'?'bg':r.device==='tablet'?'ba':'bb'}">${esc(r.device||'?')}</span></td>
          <td>${esc(r.os||'—')}</td>
          <td>${esc(r.browser||'—')}</td>
          <td>${r.city?esc(r.city)+', ':''}<span style="color:var(--ink3)">${esc(r.country||'—')}</span></td>
        </tr>`).join('')}</tbody>
      </table></div>`;
    } else {
      html += '<div class="empty">No scans yet</div>';
    }
    document.getElementById('sm-body').innerHTML = html;
  } catch(e) { document.getElementById('sm-body').innerHTML = `<div class="empty" style="color:var(--red)">${esc(e.message)}</div>`; }
}

function openEdit(id, url, label) {
  document.getElementById('edit-id').value = id;
  document.getElementById('edit-id-show').value = id;
  document.getElementById('edit-url').value = url;
  document.getElementById('edit-lbl').value = label;
  openModal('edit-ov');
}

async function doEditSave() {
  const id = document.getElementById('edit-id').value;
  const url = document.getElementById('edit-url').value.trim();
  const label = document.getElementById('edit-lbl').value.trim();
  if (!url) return toast('Enter a URL', 'err');
  try { new URL(url); } catch { return toast('Enter a valid URL', 'err'); }
  const btn = document.getElementById('edit-save-btn');
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    await apiPost({ action: 'update', id, url, label });
    toast('Destination updated — same printed QR', 'ok');
    closeModal('edit-ov');
    loadTracked();
  } catch(e) { toast('Update failed: ' + e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Save changes'; }
}

function updateBulkCnt() {
  const n = document.getElementById('bulk-input').value.split('\n').filter(l=>l.trim()).length;
  document.getElementById('bulk-cnt').textContent = `(${n} lines)`;
}

function doBulk() {
  const lines = document.getElementById('bulk-input').value.split('\n').filter(l=>l.trim());
  if (!lines.length) return toast('Add at least one line', 'err');
  const type = document.getElementById('bulk-type').value;
  const size = parseInt(document.getElementById('bulk-sz').value);
  const fg = document.getElementById('bulk-fg').value;
  const bg = document.getElementById('bulk-bg').value;

  document.getElementById('bulk-out').style.display = 'block';
  document.getElementById('bulk-out-t').textContent = `${lines.length} QR codes`;
  const grid = document.getElementById('bulk-grid');
  grid.innerHTML = '';

  lines.forEach((line, i) => {
    let content = line.trim();
    if (type === 'url') { try { new URL(content); } catch { content = 'https://' + content; } }
    if (type === 'phone') content = 'tel:' + content.replace(/\s+/g,'');

    const wrap = document.createElement('div');
    wrap.style.cssText = 'background:var(--s2);border:1px solid var(--bd);border-radius:12px;padding:11px;text-align:center';
    const qDiv = document.createElement('div');
    qDiv.style.cssText = 'background:#fff;padding:7px;border-radius:8px;display:inline-block;margin-bottom:7px';
    wrap.appendChild(qDiv);
    const lbl = document.createElement('div');
    lbl.style.cssText = 'font-size:10px;color:var(--ink2);word-break:break-all;margin-bottom:7px;font-family:var(--mono)';
    lbl.textContent = content.length > 28 ? content.slice(0,28)+'…' : content;
    wrap.appendChild(lbl);
    const dlBtn = document.createElement('button');
    dlBtn.className = 'btn btn-ghost btn-xs'; dlBtn.textContent = 'Download'; dlBtn.style.width = '100%';
    wrap.appendChild(dlBtn);
    grid.appendChild(wrap);

    setTimeout(() => {
      new QRCode(qDiv, { text: content, width: Math.min(size,200), height: Math.min(size,200), colorDark: fg, colorLight: bg, correctLevel: QRCode.CorrectLevel.M });
      setTimeout(() => {
        const cv = qDiv.querySelector('canvas');
        if (cv) dlBtn.onclick = () => dl(cv.toDataURL(), `qr-${i+1}.png`);
      }, 400);
    }, i * 80);
  });
}

function dlAllBulk() {
  document.querySelectorAll('#bulk-grid canvas').forEach((cv, i) => {
    setTimeout(() => dl(cv.toDataURL(), `qr-bulk-${i+1}.png`), i * 180);
  });
  toast('Downloading all QR codes…', 'ok');
}

function handleScanDrop(e) {
  e.preventDefault();
  if (e.dataTransfer.files[0]) scanQR(e.dataTransfer.files[0]);
}

function scanQR(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => decodeImage(img);
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function decodeImage(img) {
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  cv.getContext('2d').drawImage(img, 0, 0);
  const imgData = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
  const code = jsQR(imgData.data, imgData.width, imgData.height);
  showScan(code ? code.data : null);
}

function showScan(d) {
  const res = document.getElementById('scan-result');
  const acts = document.getElementById('scan-actions');
  if (!d) {
    res.style.display = 'none';
    toast('No QR code found', 'err');
    return;
  }
  res.style.display = 'block';
  document.getElementById('scan-text').textContent = d;
  if (d.startsWith('http')) {
    acts.innerHTML = `<a href="${esc(d)}" target="_blank" rel="noopener" class="btn btn-blue btn-sm">Open URL</a><button class="btn btn-ghost btn-sm" onclick="copyEl('scan-text')">Copy</button>`;
  } else if (d.startsWith('tel:')) {
    acts.innerHTML = `<a href="${esc(d)}" class="btn btn-green btn-sm">Call</a><button class="btn btn-ghost btn-sm" onclick="copyEl('scan-text')">Copy</button>`;
  } else if (d.startsWith('mailto:')) {
    acts.innerHTML = `<a href="${esc(d)}" class="btn btn-blue btn-sm">Open email</a><button class="btn btn-ghost btn-sm" onclick="copyEl('scan-text')">Copy</button>`;
  } else if (d.startsWith('upi://')) {
    acts.innerHTML = `<a href="${esc(d)}" class="btn btn-green btn-sm">Open UPI</a><button class="btn btn-ghost btn-sm" onclick="copyEl('scan-text')">Copy</button>`;
  } else {
    acts.innerHTML = `<button class="btn btn-ghost btn-sm" onclick="copyEl('scan-text')">Copy text</button>`;
  }
  toast('QR decoded', 'ok');
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) return toast('Camera is not supported in this browser', 'err');
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    const video = document.getElementById('cam-video');
    video.srcObject = camStream;
    await video.play();
    document.getElementById('cam-wrap').classList.add('on');
    document.getElementById('cam-toggle').textContent = 'Stop camera';
    tickCam();
  } catch {
    toast('Camera permission denied', 'err');
  }
}

function stopCamera() {
  if (camRaf) cancelAnimationFrame(camRaf);
  camRaf = 0;
  if (camStream) camStream.getTracks().forEach(t => t.stop());
  camStream = null;
  const wrap = document.getElementById('cam-wrap');
  if (wrap) wrap.classList.remove('on');
  const btn = document.getElementById('cam-toggle');
  if (btn) btn.textContent = 'Start camera';
}

function toggleCamera() {
  if (camStream) stopCamera();
  else startCamera();
}

function tickCam() {
  const video = document.getElementById('cam-video');
  if (!video || video.readyState < 2) {
    camRaf = requestAnimationFrame(tickCam);
    return;
  }
  const cv = document.createElement('canvas');
  cv.width = video.videoWidth; cv.height = video.videoHeight;
  const ctx = cv.getContext('2d');
  ctx.drawImage(video, 0, 0);
  const data = ctx.getImageData(0, 0, cv.width, cv.height);
  const code = jsQR(data.data, data.width, data.height);
  if (code) {
    showScan(code.data);
    stopCamera();
    return;
  }
  camRaf = requestAnimationFrame(tickCam);
}

function loadSetupFields() {
  if (S.workerUrl) document.getElementById('s-url').value = S.workerUrl;
  if (S.sheetId)   document.getElementById('s-sid').value = S.sheetId;
  if (S.org)       document.getElementById('s-org').value = S.org;
}

function saveSetup() {
  let wurl = document.getElementById('s-url').value.trim();
  if (wurl && !wurl.startsWith('http://') && !wurl.startsWith('https://')) {
    wurl = 'https://' + wurl;
    document.getElementById('s-url').value = wurl;
  }
  S.workerUrl = wurl;
  S.sheetId   = document.getElementById('s-sid').value.trim();
  S.org       = document.getElementById('s-org').value.trim();
  lsSet('qs_wurl', S.workerUrl); lsSet('qs_sid', S.sheetId); lsSet('qs_org', S.org);
  updateConnUI();
  if (S.workerUrl) document.getElementById('setup-warn').style.display = 'none';
}

function updateConnUI() {
  const btn = document.getElementById('conn-btn');
  if (!btn) return;
  if (S.workerUrl) { btn.className = 'conn ok'; btn.textContent = 'Worker connected'; }
  else             { btn.className = 'conn warn'; btn.textContent = 'Worker not connected'; }
}

async function testConn() {
  const el = document.getElementById('test-res');
  if (!S.workerUrl) return (el.innerHTML = '<span style="color:var(--red)">Enter a Worker URL first</span>');
  el.innerHTML = '<span style="color:var(--ink3)">Testing…</span>';
  try {
    const r = await fetch(S.workerUrl.replace(/\/+$/,'') + '/health');
    if (r.ok) {
      const j = await r.json().catch(() => ({}));
      el.innerHTML = `<span style="color:var(--green)">Reachable${j.service ? ' — ' + esc(j.service) : ''}</span>`;
    } else {
      el.innerHTML = '<span style="color:var(--amber)">Responded with status ' + r.status + '</span>';
    }
  } catch(e) {
    el.innerHTML = '<span style="color:var(--red)">Unreachable — check the URL and CORS</span>';
  }
}

async function apiPost(payload) {
  if (!S.workerUrl) throw new Error('Worker URL not set');
  const base = S.workerUrl.replace(/\/+$/, '');
  if (['create','update'].includes(payload.action)) {
    const resp = await fetch(`${base}/api/${payload.action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    try { return await resp.json(); } catch { return { success: resp.ok }; }
  }
  if (payload.action === 'list') {
    const r = await fetch(`${base}/api/list`);
    return r.json();
  }
  if (payload.action === 'getStats') {
    const r = await fetch(`${base}/api/stats/${encodeURIComponent(payload.id)}`);
    return r.json();
  }
  return { success: false, error: 'Unknown action' };
}

function copyCode(fromDisplay) {
  const el = document.getElementById(fromDisplay);
  if (!el) return toast('Code not found', 'err');
  const text = el.textContent;
  navigator.clipboard.writeText(text).then(() => toast('Code copied', 'ok')).catch(() => {
    const t = document.createElement('textarea');
    t.value = text; document.body.appendChild(t); t.select();
    document.execCommand('copy'); document.body.removeChild(t);
    toast('Copied', 'ok');
  });
}

function openModal(id)  { document.getElementById(id).classList.add('on'); }
function closeModal(id) { document.getElementById(id).classList.remove('on'); }

function copyEl(id) {
  const txt = document.getElementById(id).textContent;
  navigator.clipboard.writeText(txt).catch(() => {
    const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t);
  });
  toast('Copied', 'ok');
}
function rndId()  { return Math.random().toString(36).slice(2, 9); }
function esc(s)   { return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function v(id)    { const el = document.getElementById(id); return el ? el.value : ''; }
function ls(k)    { try { return localStorage.getItem(k) || ''; } catch { return ''; } }
function lsSet(k,val) { try { localStorage.setItem(k,val); } catch {} }
function cnt(o,k) { o[k] = (o[k]||0)+1; }
function topN(o,n){ return Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n); }
function err(msg) { toast(msg, 'err'); return null; }

let toastT;
function toast(msg, type='') {
  const el = document.getElementById('toast');
  el.textContent = msg; el.className = 'on' + (type?' '+type:'');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.className = '', 2800);
}
