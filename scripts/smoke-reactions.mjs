// End-to-end smoke test for custom emoji reactions (multi-emoji + per-emoji aggregation).
// Prereq: identity (4001) + api (4002) running, demo data seeded.
// Run: node scripts/smoke-reactions.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';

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
const login = (email, password) => json(IDENTITY, '/auth/login', { method: 'POST', body: { email, password } });
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}
const groupCount = (res, emoji) => res.reactions.find((g) => g.emoji === emoji)?.count ?? 0;
const groupMine = (res, emoji) => res.reactions.find((g) => g.emoji === emoji)?.me ?? false;

(async () => {
  console.log('1) 登录 demo / 林清越');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) demo 发一条帖');
  const post = await json(API, '/posts', { token: demo.accessToken, method: 'POST', body: { content: '自定义表情反应测试' } });
  assert(Array.isArray(post.reactions) && post.reactions.length === 0, '新帖 reactions 为空数组');

  console.log('3) 林清越用 🎉 反应');
  let res = await json(API, `/posts/${post.id}/reactions`, { token: linqy.accessToken, method: 'POST', body: { emoji: '🎉' } });
  assert(groupCount(res, '🎉') === 1 && groupMine(res, '🎉'), '🎉 计数=1 且 me=true（林清越视角）');

  console.log('4) demo 也用 🎉，并加 🔥');
  res = await json(API, `/posts/${post.id}/reactions`, { token: demo.accessToken, method: 'POST', body: { emoji: '🎉' } });
  assert(groupCount(res, '🎉') === 2, '🎉 计数=2');
  res = await json(API, `/posts/${post.id}/reactions`, { token: demo.accessToken, method: 'POST', body: { emoji: '🔥' } });
  assert(groupCount(res, '🔥') === 1 && res.reactions.length === 2, '新增 🔥，共 2 种表情');
  assert(res.reactionCount === 3, '总反应数=3');

  console.log('5) 林清越视角：🎉 me=true，🔥 me=false');
  const home = await json(API, '/timeline/public', { token: linqy.accessToken });
  const seen = home.items.find((p) => p.id === post.id);
  assert(seen && groupMine(seen, '🎉') === true, '🎉 林清越已反应');
  assert(seen && groupMine(seen, '🔥') === false, '🔥 林清越未反应');

  console.log('6) demo 取消 🎉');
  res = await json(API, `/posts/${post.id}/reactions?emoji=%F0%9F%8E%89`, { token: demo.accessToken, method: 'DELETE' });
  assert(groupCount(res, '🎉') === 1 && !groupMine(res, '🎉'), 'demo 取消后 🎉=1 且 me=false');

  console.log('\n✅ 自定义表情反应端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 反应验证失败:', err.message);
  process.exit(1);
});
