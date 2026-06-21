// E2E smoke for profile activity heatmap data + media tab filter.
// Prereq: identity (4001) + api (4002) running, demo data seeded.
// Run: node scripts/smoke-profile-tabs.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function json(base, path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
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
  console.log('1) 登录 demo');
  const demo = await json(IDENTITY, '/auth/login', { method: 'POST', body: { email: 'demo@example.com', password: 'demo12345' } });
  const token = demo.accessToken;

  console.log('2) demo 上传图并发带图帖');
  const fd = new FormData();
  fd.append('file', new Blob([Buffer.from(PNG_B64, 'base64')], { type: 'image/png' }), 'p.png');
  const up = await fetch(`${API}/media`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
  const media = await up.json();
  const post = await json(API, '/posts', { token, method: 'POST', body: { content: '主页媒体标签测试', mediaIds: [media.id] } });

  console.log('3) 媒体筛选：/users/demo/posts?filter=media');
  const mediaPage = await json(API, '/users/demo/posts?filter=media', { token });
  assert(mediaPage.items.some((p) => p.id === post.id), '媒体标签含带图帖');
  assert(mediaPage.items.every((p) => p.media.length > 0), '媒体标签全部带媒体');

  console.log('4) 活动热力图数据：/users/demo/activity');
  const act = await json(API, '/users/demo/activity', { token });
  assert(Array.isArray(act.items), 'activity.items 为数组');
  const total = act.items.reduce((s, d) => s + d.count, 0);
  assert(total >= 1, `近期发帖天计数 total=${total} ≥ 1`);

  console.log('5) 无媒体用户 media 筛选为数组（且都带媒体）');
  const linqyMedia = await json(API, '/users/linqy/posts?filter=media', { token });
  assert(Array.isArray(linqyMedia.items) && linqyMedia.items.every((p) => p.media.length > 0), 'linqy 媒体筛选合法');

  console.log('6) 清理测试帖');
  await json(API, `/posts/${post.id}`, { token, method: 'DELETE' });

  console.log('\n✅ 主页标签页(活动/媒体) 端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 验证失败:', err.message);
  process.exit(1);
});
