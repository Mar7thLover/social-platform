// End-to-end smoke test for user profiles.
// Prereq: identity (4001) + api (4002) running, demo data seeded.
// Run: node scripts/smoke-profile.mjs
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

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

(async () => {
  console.log('1) 登录 demo');
  const demo = await json(IDENTITY, '/auth/login', {
    method: 'POST',
    body: { email: 'demo@example.com', password: 'demo12345' },
  });
  const token = demo.accessToken;

  console.log('2) 查看林清越主页（demo 视角）');
  const profile = await json(API, '/users/linqy', { token });
  assert(profile.actor.username === 'linqy', 'actor.username = linqy');
  assert(profile.actor.displayName === '林清越', 'displayName 正确');
  assert(typeof profile.actor.createdAt === 'string', '带 createdAt（加入时间）');
  assert(profile.isSelf === false, 'isSelf = false');
  assert(profile.following === true, 'demo 已关注林清越（following=true）');

  console.log('3) 林清越的帖子');
  const posts = await json(API, '/users/linqy/posts', { token });
  assert(posts.items.length > 0, `有帖子（${posts.items.length} 条）`);
  assert(posts.items.every((p) => p.author.username === 'linqy'), '全部为林清越所发');

  console.log('4) demo 自己的主页 isSelf');
  const me = await json(API, '/users/demo', { token });
  assert(me.isSelf === true, 'demo 看自己 isSelf=true');

  console.log('5) 不存在的用户 404');
  let notFound = false;
  try {
    await json(API, '/users/nobody_xyz', { token });
  } catch (e) {
    notFound = e.message.includes('404');
  }
  assert(notFound, '未知用户返回 404');

  console.log('\n✅ 个人主页端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 主页验证失败:', err.message);
  process.exit(1);
});
