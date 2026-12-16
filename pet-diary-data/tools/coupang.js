// 쿠팡 파트너스 Open API 도우미 (PC에서만 실행, 앱에는 들어가지 않아요)
// 키는 coupang-key.txt (ACCESS_KEY=..., SECRET_KEY=...) 에서 읽어요.
const crypto = require('crypto');
const fs = require('fs');
const https = require('https');
const path = require('path');

function loadKeys(file = path.join(__dirname, '..', 'coupang-key.txt')) {
  // GitHub Actions 에서는 비밀값(Secrets)으로 넣은 환경변수를 써요
  if (process.env.COUPANG_ACCESS_KEY && process.env.COUPANG_SECRET_KEY)
    return { ACCESS_KEY: process.env.COUPANG_ACCESS_KEY.trim(), SECRET_KEY: process.env.COUPANG_SECRET_KEY.trim() };
  const kv = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+?)\s*$/);
    if (m) kv[m[1]] = m[2];
  }
  if (!kv.ACCESS_KEY || !kv.SECRET_KEY) throw new Error('coupang-key.txt 에 ACCESS_KEY, SECRET_KEY 가 필요해요');
  return kv;
}

function auth(method, url, keys) {
  const [p, q = ''] = url.split('?');
  const d = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z').slice(2); // yyMMddTHHmmssZ
  const sig = crypto.createHmac('sha256', keys.SECRET_KEY).update(d + method + p + q).digest('hex');
  return `CEA algorithm=HmacSHA256, access-key=${keys.ACCESS_KEY}, signed-date=${d}, signature=${sig}`;
}

function call(method, url, keys, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = https.request(
      { host: 'api-gateway.coupang.com', path: url, method, headers: { Authorization: auth(method, url, keys), 'Content-Type': 'application/json;charset=UTF-8' } },
      (res) => {
        let s = '';
        res.on('data', (c) => (s += c));
        res.on('end', () => {
          try { resolve({ status: res.statusCode, json: JSON.parse(s) }); } catch { resolve({ status: res.statusCode, text: s.slice(0, 300) }); }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

const BASE = '/v2/providers/affiliate_open_api/apis/openapi/v1';
const search = (keys, keyword, limit = 10) => call('GET', `${BASE}/products/search?keyword=${encodeURIComponent(keyword)}&limit=${limit}`, keys);
const best = (keys, categoryId, limit = 20) => call('GET', `${BASE}/products/bestcategories/${categoryId}?limit=${limit}`, keys);

module.exports = { loadKeys, call, search, best };
