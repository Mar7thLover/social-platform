// End-to-end smoke test for media upload → attach to post → serialize → public fetch.
// Prereq: identity (4001) + api (4002) + MinIO running, demo data seeded.
// Run: node scripts/smoke-media.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';

// 1x1 transparent PNG.
const PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function json(base, path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : undefined;
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

(async () => {
  console.log('1) 登录 林清越');
  const linqy = await json(IDENTITY, '/auth/login', {
    method: 'POST',
    body: { email: 'linqy@example.com', password: 'password123' },
  });
  const token = linqy.accessToken;

  console.log('2) 上传 PNG 到 /media');
  const fd = new FormData();
  fd.append('file', new Blob([Buffer.from(PNG_B64, 'base64')], { type: 'image/png' }), 'pixel.png');
  const upRes = await fetch(`${API}/media`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
  const media = await upRes.json();
  if (!upRes.ok) throw new Error(`上传失败 ${upRes.status}: ${JSON.stringify(media)}`);
  assert(media.id && media.url, `返回媒体 DTO（url=${media.url}）`);
  assert(media.type === 'image', '类型为 image');

  console.log('3) 公开 URL 可直接访问');
  const fileRes = await fetch(media.url);
  assert(fileRes.status === 200, `GET ${media.url} => 200`);
  assert((fileRes.headers.get('content-type') ?? '').includes('image/png'), 'content-type 为 image/png');

  console.log('4) 发带图帖子');
  const post = await json(API, '/posts', {
    token,
    method: 'POST',
    body: { content: '带图测试帖 🖼️', mediaIds: [media.id] },
  });
  assert(Array.isArray(post.media) && post.media.length === 1, '帖子响应含 1 张媒体');
  assert(post.media[0].id === media.id, '媒体 id 匹配');

  console.log('5) 时间线也带出媒体');
  const home = await json(API, '/timeline/home', { token });
  const found = home.items.find((p) => p.id === post.id);
  assert(found && found.media?.length === 1, '主页时间线该帖含媒体');

  console.log('\n✅ 媒体上传端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 媒体验证失败:', err.message);
  process.exit(1);
});
