// Vercel Serverless Function: /api/rsvp
// - POST { action:'submit', payload }  写入一条入住信息
// - GET  /api/rsvp?token=XXX           管理员查看全部（需 ADMIN_TOKEN）
//
// 存储：优先使用 Vercel KV（通过环境变量 KV_REST_API_URL + KV_REST_API_TOKEN）。
// 未配置 KV 时：接口仍返回成功，数据保存在用户浏览器 localStorage（前端已做兜底）。

const KEY = 'rsvp:list';

async function kvFetch(path, options) {
  const base = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!base || !token) return null; // 未配置 KV
  const res = await fetch(base + path, Object.assign({}, options, {
    headers: Object.assign({ Authorization: 'Bearer ' + token }, (options && options.headers) || {}),
  }));
  return res.json();
}

async function kvRPush(value) {
  // 使用 Upstash/Vercel KV REST：RPUSH key value
  return kvFetch('/rpush/' + encodeURIComponent(KEY) + '/' + encodeURIComponent(JSON.stringify(value)), { method: 'POST' });
}
async function kvLRange() {
  const out = await kvFetch('/lrange/' + encodeURIComponent(KEY) + '/0/-1', { method: 'GET' });
  if (!out || !out.result) return [];
  return out.result.map(function (s) { try { return JSON.parse(s); } catch (e) { return s; } });
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  try {
    if (req.method === 'GET') {
      const token = (req.query && req.query.token) || '';
      if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) {
        res.statusCode = 401;
        return res.end(JSON.stringify({ ok: false, error: 'unauthorized' }));
      }
      const data = await kvLRange();
      return res.end(JSON.stringify({ ok: true, count: data.length, data: data }));
    }

    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
      if (!body || body.action !== 'submit' || !body.payload) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ ok: false, error: 'bad request' }));
      }
      const record = Object.assign({}, body.payload, { serverAt: new Date().toISOString() });
      const kv = await kvRPush(record);
      // kv 为 null 表示未配置 KV：仍返回成功（前端本地已存）
      return res.end(JSON.stringify({ ok: true, stored: kv != null }));
    }

    res.statusCode = 405;
    return res.end(JSON.stringify({ ok: false, error: 'method not allowed' }));
  } catch (e) {
    res.statusCode = 200; // 不因后端失败而阻断用户；前端有本地兜底
    return res.end(JSON.stringify({ ok: false, error: String((e && e.message) || e) }));
  }
};
