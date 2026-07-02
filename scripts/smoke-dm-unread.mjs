// End-to-end smoke test for DM unread counts (send → unread badge → mark read → cleared).
// Prereq: identity (4001) + api (4002) running, demo data seeded.
// Run: node scripts/smoke-dm-unread.mjs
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

const login = (email, password) =>
  json(IDENTITY, '/auth/login', { method: 'POST', body: { email, password } });

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

(async () => {
  console.log('1) 登录 demo（发送）与 林清越（接收）');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) 建会话并把林清越的已读水位推到现在');
  const thread = await json(API, `/dm/with/${linqy.account.actor.id}`, {
    token: demo.accessToken,
  });
  await json(API, `/dm/${thread.id}/read`, { token: linqy.accessToken, method: 'POST' });
  const base = await json(API, '/dm/unread', { token: linqy.accessToken });

  console.log('3) demo 连发两条私信');
  const stamp = Math.floor(Date.now() / 1000);
  for (const i of [1, 2]) {
    await json(API, `/dm/${thread.id}/messages`, {
      token: demo.accessToken,
      method: 'POST',
      body: { content: `未读测试 ${stamp} #${i}` },
    });
  }

  console.log('4) 林清越视角：会话未读数与全局未读数都 +2');
  const list = await json(API, '/dm', { token: linqy.accessToken });
  const t = list.items.find((x) => x.id === thread.id);
  assert(t && t.unreadCount === 2, `会话未读数为 2（实际 ${t?.unreadCount}）`);
  const after = await json(API, '/dm/unread', { token: linqy.accessToken });
  assert(after.count === base.count + 2, `全局未读 +2（${base.count} → ${after.count}）`);

  console.log('5) 发送者自己不计未读');
  const mine = await json(API, '/dm', { token: demo.accessToken });
  const mineT = mine.items.find((x) => x.id === thread.id);
  assert(mineT && mineT.unreadCount === 0, 'demo 侧该会话未读为 0');

  console.log('6) 标记已读后清零');
  await json(API, `/dm/${thread.id}/read`, { token: linqy.accessToken, method: 'POST' });
  const cleared = await json(API, '/dm', { token: linqy.accessToken });
  const clearedT = cleared.items.find((x) => x.id === thread.id);
  assert(clearedT && clearedT.unreadCount === 0, '会话未读清零');
  const clearedTotal = await json(API, '/dm/unread', { token: linqy.accessToken });
  assert(clearedTotal.count === base.count, `全局未读回到基线（${clearedTotal.count}）`);

  console.log('7) 非参与者不能标记已读');
  let blocked = false;
  try {
    const third = await login('kayoko@example.com', 'password123');
    await json(API, `/dm/${thread.id}/read`, { token: third.accessToken, method: 'POST' });
  } catch (e) {
    blocked = e.message.includes('403') || e.message.includes('login');
  }
  assert(blocked, '第三者标记已读被拒绝（或该测试账号不存在）');

  console.log('\n✅ DM 未读数端到端验证通过');
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ DM 未读验证失败:', err.message);
  process.exit(1);
});
