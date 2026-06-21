// End-to-end smoke test for live timeline (post.created over WebSocket).
// Prereq: identity (4001) + api (4002) + realtime (4003) running, demo data seeded.
// Run: node scripts/smoke-realtime-post.mjs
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
  console.log('1) 登录 demo（观察者）与 林清越（发帖者）');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) 取「前端日常」社区，demo 连 WebSocket 并订阅该社区房间');
  const community = await call(API, '/communities/frontend');
  const channelId = (community.channels ?? []).find((c) => c.isDefault)?.id;

  const socket = io(REALTIME, { auth: { token: demo.accessToken }, transports: ['websocket'] });
  await waitFor(socket, 'ready', 6000);
  const ack = await socket.emitWithAck('subscribe:community', community.id);
  if (!ack?.ok) throw new Error('订阅社区房间失败');
  console.log(`   ✓ 已订阅 community:${community.id}`);

  console.log('3) 挂上 post 监听，然后林清越在该社区发帖');
  const gotPost = waitFor(socket, 'post', 8000);
  const marker = `实时新帖 ${Math.floor(Date.now() / 1000)}`;
  await call(API, '/posts', {
    token: linqy.accessToken,
    method: 'POST',
    body: { content: marker, channelId },
  });

  console.log('4) 等待实时新帖抵达…');
  const post = await gotPost;
  console.log('   收到帖子:', post.contentSource ?? post.contentHtml);
  if (post.community?.id !== community.id) throw new Error('收到的帖子社区不匹配');
  if (!(post.contentHtml ?? '').includes(marker)) throw new Error('收到的帖子内容不匹配');

  console.log('\n✅ 时间线实时增量端到端验证通过');
  socket.close();
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ 实时新帖验证失败:', err.message);
  process.exit(1);
});
