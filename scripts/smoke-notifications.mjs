// One-shot smoke test for the notifications feature. Run: node scripts/smoke-notifications.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';
const tag = Date.now().toString(36);

async function call(base, path, { token, method = 'GET', body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = text;
  }
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return json;
}

const register = (name) =>
  call(IDENTITY, '/auth/register', {
    method: 'POST',
    body: {
      username: `${name}_${tag}`,
      email: `${name}_${tag}@example.com`,
      password: 'password123',
      displayName: name,
    },
  });

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

(async () => {
  console.log('1) 注册 Alice / Bob');
  const alice = await register('Alice');
  const bob = await register('Bob');
  const aToken = alice.accessToken;
  const bToken = bob.accessToken;
  const aActor = alice.account.actor.id;

  console.log('2) Alice 发帖');
  const post = await call(API, '/posts', {
    token: aToken,
    method: 'POST',
    body: { content: '大家好，这是我的第一帖 👋' },
  });

  console.log('3) Bob 关注 / 点赞 / 回复 Alice');
  await call(API, `/follows/${aActor}`, { token: bToken, method: 'POST' });
  await call(API, `/posts/${post.id}/reactions`, { token: bToken, method: 'POST', body: { emoji: '❤️' } });
  await call(API, '/posts', { token: bToken, method: 'POST', body: { content: '欢迎欢迎！', inReplyToId: post.id } });

  console.log('4) Alice 给自己点赞（不应产生通知）');
  await call(API, `/posts/${post.id}/reactions`, { token: aToken, method: 'POST', body: { emoji: '👍' } });

  console.log('5) 读取 Alice 的通知');
  const page = await call(API, '/notifications', { token: aToken });
  const types = page.items.map((n) => n.type).sort();
  console.log('   通知类型:', types);
  assert(page.items.length === 3, `Alice 应有 3 条通知（实际 ${page.items.length}）`);
  assert(JSON.stringify(types) === JSON.stringify(['follow', 'reaction', 'reply']), '类型为 follow/reaction/reply');
  assert(page.items.every((n) => n.actor?.displayName === 'Bob'), '触发者均为 Bob');
  assert(page.items.find((n) => n.type === 'reaction')?.post?.id === post.id, 'reaction 通知关联到帖子');

  console.log('6) 未读计数');
  const before = await call(API, '/notifications/unread-count', { token: aToken });
  assert(before.count === 3, `未读数应为 3（实际 ${before.count}）`);

  console.log('7) 标记全部已读');
  const marked = await call(API, '/notifications/read', { token: aToken, method: 'POST', body: {} });
  assert(marked.updated === 3, `应标记 3 条已读（实际 ${marked.updated}）`);
  const after = await call(API, '/notifications/unread-count', { token: aToken });
  assert(after.count === 0, `标记后未读数应为 0（实际 ${after.count}）`);

  console.log('8) Bob 不应因 Alice 的自赞收到通知');
  const bobNotifs = await call(API, '/notifications', { token: bToken });
  assert(bobNotifs.items.length === 0, `Bob 应有 0 条通知（实际 ${bobNotifs.items.length}）`);

  console.log('\n✅ 通知系统端到端冒烟全部通过');
})().catch((err) => {
  console.error('\n❌ 冒烟失败:', err.message);
  process.exit(1);
});
