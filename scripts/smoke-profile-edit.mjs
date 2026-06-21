// End-to-end smoke test for profile editing (PATCH /users/me).
// Prereq: identity (4001) + api (4002) running.
// Run: node scripts/smoke-profile-edit.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';
const tag = Date.now().toString(36);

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
  console.log('1) 注册临时用户');
  const username = `editor_${tag}`;
  const reg = await json(IDENTITY, '/auth/register', {
    method: 'POST',
    body: { username, email: `${username}@example.com`, password: 'password123', displayName: '初始昵称' },
  });
  const token = reg.accessToken;

  console.log('2) PATCH /users/me 更新昵称/简介/头像');
  const updated = await json(API, '/users/me', {
    token,
    method: 'PATCH',
    body: {
      displayName: '编辑后的名字 ✨',
      summary: '这是我的新简介，支持中文。',
      avatarUrl: 'http://localhost:9000/media/uploads/test/a.png',
    },
  });
  assert(updated.displayName === '编辑后的名字 ✨', '返回的昵称已更新');

  console.log('3) GET 资料反映更新');
  const profile = await json(API, `/users/${username}`, { token });
  assert(profile.actor.displayName === '编辑后的名字 ✨', '昵称已持久化');
  assert(profile.actor.summary === '这是我的新简介，支持中文。', '简介已持久化');
  assert(profile.actor.avatarUrl === 'http://localhost:9000/media/uploads/test/a.png', '头像 URL 已持久化');
  assert(profile.isSelf === true, '自己看自己 isSelf=true');

  console.log('4) 部分更新不影响其他字段');
  await json(API, '/users/me', { token, method: 'PATCH', body: { summary: '只改简介' } });
  const after = await json(API, `/users/${username}`, { token });
  assert(after.actor.displayName === '编辑后的名字 ✨', '昵称保持不变');
  assert(after.actor.summary === '只改简介', '简介已更新');

  console.log('\n✅ 资料编辑端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 资料编辑验证失败:', err.message);
  process.exit(1);
});
