// Seeds a clean, UTF-8-correct Chinese demo dataset through the real APIs
// (so business logic, counts, AP URIs and notifications all stay consistent).
//
// Prereq: identity (4001) + api (4002) running. Run: node scripts/seed-demo.mjs
const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';

async function call(base, path, { token, method = 'GET', body } = {}) {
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

async function register(u) {
  const r = await call(IDENTITY, '/auth/register', { method: 'POST', body: u });
  return { ...u, token: r.accessToken, actorId: r.account.actor.id, accountId: r.account.id };
}

const post = (u, body) => call(API, '/posts', { token: u.token, method: 'POST', body });
const react = (u, id, emoji = '❤️') =>
  call(API, `/posts/${id}/reactions`, { token: u.token, method: 'POST', body: { emoji } });
const follow = (u, actorId) => call(API, `/follows/${actorId}`, { token: u.token, method: 'POST' });
const join = (u, slug) => call(API, `/communities/${slug}/join`, { token: u.token, method: 'POST' });

async function makeCommunity(owner, c, extraChannels = []) {
  await call(API, '/communities', {
    token: owner.token,
    method: 'POST',
    body: { slug: c.slug, name: c.name, description: c.description },
  });
  for (const ch of extraChannels) {
    await call(API, `/communities/${c.slug}/channels`, { token: owner.token, method: 'POST', body: ch });
  }
  const full = await call(API, `/communities/${c.slug}`);
  const defaultChannel = full.channels?.find((x) => x.isDefault) ?? full.channels?.[0];
  return { ...c, channels: full.channels ?? [], defaultChannelId: defaultChannel?.id };
}

(async () => {
  console.log('注册用户…');
  const demo = await register({ username: 'demo', email: 'demo@example.com', password: 'demo12345', displayName: '演示账号' });
  const linqy = await register({ username: 'linqy', email: 'linqy@example.com', password: 'password123', displayName: '林清越' });
  const haozi = await register({ username: 'haozi', email: 'haozi@example.com', password: 'password123', displayName: '江浩' });
  const amika = await register({ username: 'amika', email: 'amika@example.com', password: 'password123', displayName: '美香' });
  const tang = await register({ username: 'tangtang', email: 'tang@example.com', password: 'password123', displayName: '糖糖' });
  const everyone = [demo, linqy, haozi, amika, tang];

  console.log('创建社区与频道…');
  const frontend = await makeCommunity(linqy, {
    slug: 'frontend', name: '前端日常', description: '聊聊 React / TypeScript / 设计系统，以及一切让人头秃又上头的前端话题。',
  }, [
    { name: '碎碎念', type: 'chat', slug: 'chat', topic: '随便聊聊' },
    { name: '好文分享', type: 'blog', slug: 'blog', topic: '值得一读的长文' },
  ]);
  const photo = await makeCommunity(haozi, {
    slug: 'photo', name: '胶片摄影', description: '记录光影、城市与日常的颗粒感。欢迎晒片、交流器材与冲洗心得。',
  }, [
    { name: '今日一张', type: 'media', slug: 'daily', topic: '每天一张你最满意的' },
  ]);
  const life = await makeCommunity(amika, {
    slug: 'life', name: '生活方式', description: '好物、咖啡与城市漫步。把平淡的日子过得有点意思。',
  });
  const communities = [frontend, photo, life];

  console.log('成员加入…');
  for (const u of everyone) for (const c of communities) {
    try { await join(u, c.slug); } catch { /* owner already in */ }
  }

  console.log('建立关注关系…');
  await follow(demo, linqy.actorId);
  await follow(demo, haozi.actorId);
  await follow(demo, amika.actorId);
  await follow(linqy, haozi.actorId);
  await follow(haozi, linqy.actorId);
  await follow(tang, linqy.actorId);

  console.log('发布社区帖子…');
  const p1 = await post(linqy, {
    channelId: frontend.defaultChannelId,
    content: '## 今天重构了设计系统的 Token\n\n把颜色、间距、圆角都收敛到 CSS 变量后，主题切换一下就顺了。\n\n- 语义化命名：`--primary` / `--muted` 而不是 `--purple-500`\n- 暗色只覆盖变量，组件零改动\n- 配合 `prose` 排版长文也好看\n\n你们的 Token 是怎么组织的？',
  });
  const p2 = await post(haozi, {
    channelId: photo.channels.find((c) => c.slug === 'daily')?.id ?? photo.defaultChannelId,
    title: '黄昏的天台',
    content: '傍晚六点的逆光，柯达 **Portra 400**，机身 Contax T2。\n\n> 颗粒不是噪点，是时间的质感。\n\n冲扫店老板说这卷宽容度拉满，高光压得住。下次想试试 Cinestill 800T 拍夜景。',
  });
  const p3 = await post(amika, {
    channelId: life.defaultChannelId,
    content: '周末的小确幸 ☕️\n\n新到的耶加雪菲，水温 92°C，闷蒸 30 秒，花香一下就出来了。配一本旧书，一个下午就这么过去了。',
  });
  await post(linqy, {
    channelId: frontend.channels.find((c) => c.slug === 'blog')?.id ?? frontend.defaultChannelId,
    title: '我理解的「组合优于配置」',
    content: '很多组件库的痛苦，源于把所有可能性都塞进 `props`。\n\n与其 `<Button variant size icon loading block>`，不如把结构暴露出来，让使用者用更小的积木拼。\n\n```tsx\n<Button>\n  <Spinner />\n  保存\n</Button>\n```\n\n灵活度和可维护性，往往在组合里。',
  });

  console.log('发布主页/公开帖…');
  const d1 = await post(demo, {
    content: '终于把个人主页搬到这个平台啦 🎉 一边记录一边折腾，欢迎来玩～',
  });
  await post(tang, { content: '有没有人周末一起去看胶片展？据说有森山大道的原作。' });

  console.log('互动（点赞 / 回复 / 触发通知）…');
  // 让 demo 收到通知：别人点赞 / 回复 / 关注 demo
  await react(linqy, d1.id, '🎉');
  await react(amika, d1.id, '❤️');
  await post(haozi, { content: '欢迎欢迎！你的头像很好看～', inReplyToId: d1.id });
  await follow(amika, demo.actorId);

  // 社区帖子的热度
  await react(demo, p1.id, '👍');
  await react(haozi, p1.id, '🔥');
  await react(tang, p1.id, '❤️');
  await post(haozi, { content: '我们也是全量收敛到变量，主题切换确实清爽多了。', inReplyToId: p1.id });
  await react(demo, p2.id, '😍');
  await react(linqy, p2.id, '📷');
  await post(amika, { content: '这张氛围感绝了，求原图当壁纸！', inReplyToId: p2.id });
  await react(haozi, p3.id, '☕️');

  console.log('\n✅ 示例数据生成完成');
  console.log('   登录账号: demo@example.com / demo12345（演示账号，已有通知与关注）');
})().catch((err) => {
  console.error('\n❌ seed 失败:', err.message);
  process.exit(1);
});
