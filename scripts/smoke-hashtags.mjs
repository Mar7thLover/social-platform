// E2E smoke for hashtags. Prereq: identity (4001) + api (4002) running, migrated.
// Run: node scripts/smoke-hashtags.mjs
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
  const tag = `smoke${Date.now().toString(36)}`;
  console.log('1) 登录 demo');
  const demo = await login('demo@example.com', 'demo12345');

  console.log(`2) 发帖带 #${tag}`);
  const post = await call(API, '/posts', {
    token: demo.accessToken,
    method: 'POST',
    body: { content: `话题测试 #${tag} 和 #Social` },
  });
  assert(Array.isArray(post.tags), '返回 tags 数组');
  assert(post.tags.includes(tag), `tags 含 ${tag}`);
  assert(post.tags.includes('social'), 'tags 含 social（小写）');
  assert(String(post.contentHtml).includes(`/tag/${tag}`), 'HTML 含话题链接');

  console.log('3) 话题详情与时间线');
  const info = await call(API, `/tags/${tag}`);
  assert(info.name === tag, 'GET /tags/:name 正确');
  assert(info.postCount >= 1, 'postCount >= 1');

  const page = await call(API, `/tags/${tag}/posts`, { token: demo.accessToken });
  assert(page.items.some((p) => p.id === post.id), '话题时间线含该帖');

  console.log('4) 热门话题含该标签');
  const trending = await call(API, '/tags/trending?limit=50');
  assert(trending.some((t) => t.name === tag), 'trending 含该标签');

  console.log('5) 搜索露出标签');
  const search = await call(API, `/search?q=${encodeURIComponent(tag)}`, { token: demo.accessToken });
  assert((search.tags ?? []).some((t) => t.name === tag), 'search.tags 含该标签');

  console.log('6) 编辑移除标签');
  const edited = await call(API, `/posts/${post.id}`, {
    token: demo.accessToken,
    method: 'PATCH',
    body: { content: '已去掉话题' },
  });
  assert(!edited.tags.includes(tag), '编辑后 tags 不再含该标签');

  console.log('7) 清理');
  await call(API, `/posts/${post.id}`, { token: demo.accessToken, method: 'DELETE' });

  console.log('\n✅ 话题标签 端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 话题标签验证失败:', err.message);
  process.exit(1);
});
