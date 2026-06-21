// End-to-end smoke test for realtime notifications over WebSocket.
// Prereq: identity (4001) + api (4002) + realtime (4003) running, demo data seeded.
// Run: node scripts/smoke-realtime.mjs
import { io } from 'socket.io-client';

const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';
const REALTIME = 'http://localhost:4003';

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

const login = (email, password) => call(IDENTITY, '/auth/login', { method: 'POST', body: { email, password } });

function waitFor(socket, event, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`等待 "${event}" 超时 (${ms}ms)`)), ms);
    socket.once(event, (data) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

(async () => {
  console.log('1) 登录 demo 与 林清越');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) demo 建立 WebSocket 连接并鉴权');
  const socket = io(REALTIME, { auth: { token: demo.accessToken }, transports: ['websocket'] });
  const ready = await waitFor(socket, 'ready', 6000);
  if (ready.accountId !== demo.account.id) throw new Error('ready 的 accountId 不匹配');
  console.log(`   ✓ 已连接并加入房间 account:${ready.accountId}`);

  console.log('3) 挂上 notification 监听，然后让林清越点赞 demo 的新帖');
  const gotNotif = waitFor(socket, 'notification', 8000);
  const post = await call(API, '/posts', {
    token: demo.accessToken,
    method: 'POST',
    body: { content: '实时推送测试帖 🚀' },
  });
  await call(API, `/posts/${post.id}/reactions`, {
    token: linqy.accessToken,
    method: 'POST',
    body: { emoji: '🔥' },
  });

  console.log('4) 等待实时通知抵达…');
  const notif = await gotNotif;
  console.log('   收到:', JSON.stringify(notif));
  if (notif.type !== 'reaction') throw new Error(`期望 type=reaction，实际 ${notif.type}`);
  if (notif.postId !== post.id) throw new Error('通知关联的帖子 id 不匹配');

  console.log('\n✅ 实时 WebSocket 通知端到端验证通过');
  socket.close();
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ 实时验证失败:', err.message);
  process.exit(1);
});
