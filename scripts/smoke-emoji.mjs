// E2E smoke for custom emoji (upload → list → react with :shortcode:).
// Prereq: identity (4001) + api (4002) + MinIO running, seeded.
// Run: node scripts/smoke-emoji.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const code = `t${Date.now().toString(36)}`;

async function call(base, path, { token, method = 'GET', body, raw } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (raw) return { status: res.status };
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : undefined;
}
async function uploadEmoji(token, shortcode) {
  const fd = new FormData();
  fd.append('shortcode', shortcode);
  fd.append('file', new Blob([Buffer.from(PNG, 'base64')], { type: 'image/png' }), 'e.png');
  const res = await fetch(`${API}/emojis`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
  return { status: res.status, body: res.ok ? await res.json() : await res.text() };
}
function assert(c, m) { if (!c) throw new Error(`ASSERT FAILED: ${m}`); console.log(`  ✓ ${m}`); }

(async () => {
  console.log('1) 登录 demo');
  const demo = await (await fetch(IDENTITY + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@example.com', password: 'demo12345' }) })).json();
  const token = demo.accessToken;

  console.log(`2) 上传自定义表情 :${code}:`);
  const up = await uploadEmoji(token, code);
  assert(up.status === 201 || up.status === 200, `上传成功 (${up.status})`);
  assert(up.body.shortcode === code && up.body.url, '返回 shortcode + url');

  console.log('3) 列表含该表情');
  const list = await call(API, '/emojis');
  assert(list.some((e) => e.shortcode === code), 'GET /emojis 含该表情');

  console.log('4) 用自定义表情反应帖子');
  const post = await call(API, '/posts', { token, method: 'POST', body: { content: '自定义表情反应测试' } });
  const res = await call(API, `/posts/${post.id}/reactions`, { token, method: 'POST', body: { emoji: `:${code}:` } });
  assert(res.reactions.some((g) => g.emoji === `:${code}:` && g.count === 1 && g.me), `反应 :${code}: 计数=1`);

  console.log('5) 重复 shortcode → 409');
  assert((await uploadEmoji(token, code)).status === 409, '重复被拒（409）');

  console.log('6) 非法 shortcode → 400');
  assert((await uploadEmoji(token, 'BAD CODE!')).status === 400, '非法标识被拒（400）');

  console.log('7) 清理帖子');
  await call(API, `/posts/${post.id}`, { token, method: 'DELETE' });

  console.log('\n✅ 自定义表情 端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 自定义表情验证失败:', err.message);
  process.exit(1);
});
