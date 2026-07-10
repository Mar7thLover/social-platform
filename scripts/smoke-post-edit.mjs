// E2E smoke for post editing. Prereq: identity (4001) + api (4002) running.
// Run: node scripts/smoke-post-edit.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';

async function call(base, path, { token, method = 'GET', body, raw } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (raw) return { status: res.status, ok: res.ok, text };
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : undefined;
}
const login = (e, p) => call(IDENTITY, '/auth/login', { method: 'POST', body: { email: e, password: p } });
function assert(c, m) {
  if (!c) throw new Error(`ASSERT FAILED: ${m}`);
  console.log(`  ✓ ${m}`);
}

(async () => {
  console.log('1) 登录 demo / 林清越');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) demo 发帖');
  const post = await call(API, '/posts', {
    token: demo.accessToken,
    method: 'POST',
    body: { content: '编辑前原文' },
  });
  assert(post.editedAt === null, '新建帖 editedAt 为 null');
  assert(post.contentSource === '编辑前原文', '原文正确');

  console.log('3) 编辑帖子');
  const edited = await call(API, `/posts/${post.id}`, {
    token: demo.accessToken,
    method: 'PATCH',
    body: { content: '编辑后正文 #smoke' },
  });
  assert(!!edited.editedAt, '编辑后 editedAt 有值');
  assert(edited.contentSource === '编辑后正文 #smoke', 'contentSource 已更新');
  assert(String(edited.contentHtml).includes('编辑后正文'), 'contentHtml 已重渲染');

  console.log('4) GET 详情可见编辑结果');
  const got = await call(API, `/posts/${post.id}`, { token: demo.accessToken });
  assert(got.contentSource === '编辑后正文 #smoke', '详情 contentSource 正确');
  assert(!!got.editedAt, '详情 editedAt 有值');

  console.log('5) 他人不能编辑（403）');
  const denied = await call(API, `/posts/${post.id}`, {
    token: linqy.accessToken,
    method: 'PATCH',
    body: { content: '恶意篡改' },
    raw: true,
  });
  assert(denied.status === 403, '他人编辑被拒（403）');

  console.log('6) 空更新被拒（400）');
  const empty = await call(API, `/posts/${post.id}`, {
    token: demo.accessToken,
    method: 'PATCH',
    body: {},
    raw: true,
  });
  assert(empty.status === 400, '空更新被拒（400）');

  console.log('7) 清理');
  await call(API, `/posts/${post.id}`, { token: demo.accessToken, method: 'DELETE' });

  console.log('\n✅ 帖子编辑 端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 帖子编辑验证失败:', err.message);
  process.exit(1);
});
