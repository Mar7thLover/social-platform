// E2E smoke for community roles + moderation permissions.
// Prereq: identity (4001) + api (4002) running, demo data seeded.
// Run: node scripts/smoke-roles.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';

async function call(base, path, { token, method = 'GET', body, raw } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (raw) return { ok: res.ok, status: res.status, body: text };
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : undefined;
}
const login = (email, password) => call(IDENTITY, '/auth/login', { method: 'POST', body: { email, password } });
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

(async () => {
  console.log('1) 登录 林清越(owner of frontend) / demo / 江浩 / 糖糖');
  const linqy = await login('linqy@example.com', 'password123');
  const demo = await login('demo@example.com', 'demo12345');
  const haozi = await login('haozi@example.com', 'password123');
  const tang = await login('tang@example.com', 'password123');

  const community = await call(API, '/communities/frontend', { token: linqy.accessToken });
  assert(community.myRole === 'owner', '林清越在 frontend 是 owner');
  const channelId = (community.channels ?? []).find((c) => c.isDefault)?.id;

  console.log('2) owner 把 demo 设为 moderator');
  await call(API, `/communities/frontend/members/${demo.account.actor.id}`, {
    token: linqy.accessToken,
    method: 'PATCH',
    body: { role: 'moderator' },
  });
  const members = await call(API, '/communities/frontend/members', { token: linqy.accessToken });
  assert(members.find((m) => m.actor.id === demo.account.actor.id)?.role === 'moderator', 'demo 现在是 moderator');

  console.log('3) 版主 demo 删除 江浩 在该社区的帖子');
  const post = await call(API, '/posts', { token: haozi.accessToken, method: 'POST', body: { content: '将被版主删除的帖子', channelId } });
  await call(API, `/posts/${post.id}`, { token: demo.accessToken, method: 'DELETE' });
  const gone = await call(API, `/posts/${post.id}`, { token: demo.accessToken, raw: true });
  assert(gone.status === 404, '帖子已被版主删除（404）');

  console.log('4) 普通成员 糖糖 不能改角色（403）');
  const denied = await call(API, `/communities/frontend/members/${haozi.account.actor.id}`, {
    token: tang.accessToken,
    method: 'PATCH',
    body: { role: 'moderator' },
    raw: true,
  });
  assert(denied.status === 403, '成员改角色被拒（403）');

  console.log('5) 不能把成员设为 owner（400）');
  const ownerDenied = await call(API, `/communities/frontend/members/${haozi.account.actor.id}`, {
    token: linqy.accessToken,
    method: 'PATCH',
    body: { role: 'owner' },
    raw: true,
  });
  assert(ownerDenied.status === 400, '设为 owner 被拒（400）');

  console.log('6) 非版主不能删他人帖子（403）');
  const p2 = await call(API, '/posts', { token: haozi.accessToken, method: 'POST', body: { content: '糖糖删不掉的帖子', channelId } });
  const delDenied = await call(API, `/posts/${p2.id}`, { token: tang.accessToken, method: 'DELETE', raw: true });
  assert(delDenied.status === 403, '普通成员删他人帖被拒（403）');

  console.log('\n✅ 身份组 + 权限 端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 角色验证失败:', err.message);
  process.exit(1);
});
