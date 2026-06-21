// E2E smoke for pinned posts. Prereq: identity (4001) + api (4002) running, seeded.
// Run: node scripts/smoke-pinned.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';

async function call(base, path, { token, method = 'GET', body, raw } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (raw) return { status: res.status, ok: res.ok };
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : undefined;
}
const login = (e, p) => call(IDENTITY, '/auth/login', { method: 'POST', body: { email: e, password: p } });
function assert(c, m) { if (!c) throw new Error(`ASSERT FAILED: ${m}`); console.log(`  ✓ ${m}`); }
const has = (page, id) => page.items.some((p) => p.id === id);

(async () => {
  console.log('1) 登录 demo / 林清越');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) demo 发帖并置顶');
  const post = await call(API, '/posts', { token: demo.accessToken, method: 'POST', body: { content: '置顶测试帖' } });
  const pinned = await call(API, `/posts/${post.id}/pin`, { token: demo.accessToken, method: 'POST' });
  assert(!!pinned.pinnedAt, '置顶后 pinnedAt 有值');

  console.log('3) 置顶列表含该帖，普通列表不含（避免重复）');
  assert(has(await call(API, '/users/demo/posts?filter=pinned', { token: demo.accessToken }), post.id), 'pinned 列表含该帖');
  assert(!has(await call(API, '/users/demo/posts', { token: demo.accessToken }), post.id), '普通列表已排除置顶帖');

  console.log('4) 取消置顶后回到普通列表');
  const unp = await call(API, `/posts/${post.id}/pin`, { token: demo.accessToken, method: 'DELETE' });
  assert(unp.pinnedAt === null, '取消后 pinnedAt 为 null');
  assert(has(await call(API, '/users/demo/posts', { token: demo.accessToken }), post.id), '普通列表重新含该帖');

  console.log('5) 他人不能置顶你的帖（403）');
  const denied = await call(API, `/posts/${post.id}/pin`, { token: linqy.accessToken, method: 'POST', raw: true });
  assert(denied.status === 403, '他人置顶被拒（403）');

  console.log('6) 清理');
  await call(API, `/posts/${post.id}`, { token: demo.accessToken, method: 'DELETE' });

  console.log('\n✅ 置顶帖 端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 置顶验证失败:', err.message);
  process.exit(1);
});
