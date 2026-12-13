// QR Studio — Cloudflare Worker redirect + API
// Set APPS_SCRIPT_URL before deploy. Prefer wrangler secret / env in production.

const APPS_SCRIPT_URL = 'YOUR_APPS_SCRIPT_URL_HERE';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method;
    const rawPath = url.pathname;
    const knownRoutes = ['/r/', '/api/', '/health'];
    let path = rawPath;
    for (const route of knownRoutes) {
      const idx = rawPath.indexOf(route);
      if (idx > 0) { path = rawPath.slice(idx); break; }
    }

    const scriptUrl = (env && env.APPS_SCRIPT_URL) || APPS_SCRIPT_URL;

    if (method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (path === '/' || path === '/health') {
      let scriptStatus = 'unknown';
      try {
        const r = await callScript(scriptUrl, 'GET', 'action=ping', null);
        scriptStatus = r ? 'ok' : 'error';
      } catch (e) { scriptStatus = 'error: ' + e.message; }
      return Response.json({
        status: 'ok', service: 'QR Studio Worker',
        version: '1.4', scriptStatus
      }, { headers: CORS });
    }

    if (path.startsWith('/r/')) {
      const id = decodeURIComponent(path.slice(3).split('?')[0]);
      if (!id) return new Response(null, { status: 302, headers: { 'Location': '/' } });

      const finalUrl = await getUrl(scriptUrl, id);
      if (!finalUrl) {
        return new Response(
          '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR not found</title></head>' +
          '<body style="font-family:system-ui,sans-serif;text-align:center;padding:64px 20px;background:#07080f;color:#9aa3c7">' +
          '<h1 style="color:#eef0ff;font-size:22px">QR code not found</h1>' +
          '<p>This tracking ID is missing or inactive.</p>' +
          '<p style="font-size:12px;margin-top:24px;color:#5b6388">QR Studio</p>' +
          '</body></html>',
          { status: 404, headers: { 'Content-Type': 'text/html;charset=utf-8' } }
        );
      }

      ctx.waitUntil(logScan(scriptUrl, request, id));
      return new Response(null, { status: 302, headers: { 'Location': finalUrl } });
    }

    if (path === '/api/create' && method === 'POST') {
      try {
        const body = await request.json();
        const r = await callScript(scriptUrl, 'POST', null, { action: 'create', ...body });
        return Response.json(r || { success: false, error: 'No response from script' }, { headers: CORS });
      } catch (e) {
        return Response.json({ success: false, error: e.message }, { headers: CORS });
      }
    }

    if (path === '/api/update' && method === 'POST') {
      try {
        const body = await request.json();
        const r = await callScript(scriptUrl, 'POST', null, { action: 'update', ...body });
        return Response.json(r || { success: false, error: 'No response from script' }, { headers: CORS });
      } catch (e) {
        return Response.json({ success: false, error: e.message }, { headers: CORS });
      }
    }

    if (path === '/api/shorten' && method === 'POST') {
      try {
        const body = await request.json();
        if (!body.url || !body.id) return Response.json({ success: false, error: 'url and id required' }, { headers: CORS });
        await callScript(scriptUrl, 'POST', null, { action: 'create', id: body.id, url: body.url, label: body.label || 'Short Link', campaign: 'shortener' });
        const shortUrl = `${new URL(request.url).origin}/r/${body.id}`;
        return Response.json({ success: true, shortUrl, id: body.id }, { headers: CORS });
      } catch (e) {
        return Response.json({ success: false, error: e.message }, { headers: CORS });
      }
    }

    if (path === '/api/list') {
      try {
        const r = await callScript(scriptUrl, 'GET', 'action=list', null);
        return Response.json(r || { success: false, qrs: [] }, { headers: CORS });
      } catch (e) {
        return Response.json({ success: false, qrs: [], error: e.message }, { headers: CORS });
      }
    }

    if (path.startsWith('/api/stats/')) {
      const id = decodeURIComponent(path.slice(11));
      try {
        const r = await callScript(scriptUrl, 'POST', null, { action: 'getStats', id });
        return Response.json(r || { success: false, stats: { total: 0, rows: [] } }, { headers: CORS });
      } catch (e) {
        return Response.json({ success: false, stats: { total: 0, rows: [] } }, { headers: CORS });
      }
    }

    return new Response('Not found', { status: 404 });
  }
};

async function callScript(scriptUrl, method, queryString, body) {
  const fetchUrl = queryString ? scriptUrl + '?' + queryString : scriptUrl;
  const options = {
    method,
    redirect: 'follow',
    headers: { 'User-Agent': 'QR-Studio-Worker/1.4' },
  };
  if (method === 'POST' && body) {
    options.headers['Content-Type'] = 'text/plain;charset=utf-8';
    options.body = JSON.stringify(body);
  }
  const resp = await fetch(fetchUrl, options);
  const text = await resp.text();
  if (text.trimStart().startsWith('<')) {
    throw new Error('Apps Script returned HTML — redeploy with Execute as: Me, Access: Anyone');
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error('Invalid JSON from Apps Script: ' + text.substring(0, 100));
  }
}

async function getUrl(scriptUrl, id) {
  try {
    const r = await callScript(scriptUrl, 'GET', 'action=getUrl&id=' + encodeURIComponent(id), null);
    return r && r.success && r.url ? r.url : null;
  } catch (e) {
    console.error('getUrl failed:', e.message);
    return null;
  }
}

async function logScan(scriptUrl, request, id) {
  const ip      = request.headers.get('CF-Connecting-IP') || 'unknown';
  const ua      = request.headers.get('User-Agent') || '';
  const country = request.headers.get('CF-IPCountry') || '';
  const city    = request.cf?.city   || '';
  const region  = request.cf?.region || '';
  try {
    await callScript(scriptUrl, 'POST', null, {
      action: 'logScan', id, ip, ua,
      device:  detectDevice(ua),
      os:      detectOS(ua),
      browser: detectBrowser(ua),
      city, region, country
    });
  } catch (e) {
    console.error('logScan failed:', e.message);
  }
}

function detectDevice(ua) {
  if (/tablet|ipad/i.test(ua)) return 'tablet';
  if (/mobile|android|iphone/i.test(ua)) return 'mobile';
  return 'desktop';
}
function detectOS(ua) {
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad/i.test(ua)) return 'iOS';
  if (/windows nt 10/i.test(ua)) return 'Windows 10/11';
  if (/windows/i.test(ua)) return 'Windows';
  if (/mac os x/i.test(ua)) return 'macOS';
  if (/linux/i.test(ua)) return 'Linux';
  return 'Unknown';
}
function detectBrowser(ua) {
  if (/samsungbrowser/i.test(ua)) return 'Samsung Browser';
  if (/edg\//i.test(ua)) return 'Edge';
  if (/chrome\/[0-9]/i.test(ua) && !/edg/.test(ua)) return 'Chrome';
  if (/firefox/i.test(ua)) return 'Firefox';
  if (/safari/i.test(ua) && !/chrome/i.test(ua)) return 'Safari';
  return 'Unknown';
}
