// E2E smoke for reply threads + community join/leave state.
// Prereq: identity (4001) + api (4002) running, demo data seeded.
// Run: node scripts/smoke-replies-join.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';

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
const login = (email, password) => json(IDENTITY, '/auth/login', { method: 'POST', body: { email, password } });
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

(async () => {
  console.log('1) 登录 demo / 林清越');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) demo 发帖，林清越回复');
  const post = await json(API, '/posts', { token: demo.accessToken, method: 'POST', body: { content: '回复功能测试帖' } });
  const reply = await json(API, '/posts', { token: linqy.accessToken, method: 'POST', body: { content: '这是一条回复', inReplyToId: post.id } });
  assert(reply.id, '回复已创建');

  console.log('3) 帖子详情与回复列表');
  const detail = await json(API, `/posts/${post.id}`, { token: demo.accessToken });
  assert(detail.replyCount >= 1, `replyCount=${detail.replyCount}`);
  const replies = await json(API, `/posts/${post.id}/replies`, { token: demo.accessToken });
  assert(replies.some((r) => r.id === reply.id), '回复列表含该回复');
  assert(replies.every((r) => Array.isArray(r.reactions)), '回复带 reactions 聚合字段');

  console.log('4) 加入/退出状态：demo 退出再加入「生活方式」');
  let c = await json(API, '/communities/life', { token: demo.accessToken });
  assert(c.joined === true, '初始 demo 已加入 life');
  await json(API, '/communities/life/leave', { token: demo.accessToken, method: 'DELETE' });
  c = await json(API, '/communities/life', { token: demo.accessToken });
  assert(c.joined === false, '退出后 joined=false');
  await json(API, '/communities/life/join', { token: demo.accessToken, method: 'POST' });
  c = await json(API, '/communities/life', { token: demo.accessToken });
  assert(c.joined === true && c.membershipStatus === 'active', '重新加入后 joined=true');

  console.log('5) 匿名查看社区 joined=false');
  const anon = await json(API, '/communities/life');
  assert(anon.joined === false, '未登录 joined=false');

  console.log('\n✅ 回复 + 加入/退出 端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 验证失败:', err.message);
  process.exit(1);
});
