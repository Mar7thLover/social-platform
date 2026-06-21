// End-to-end smoke test for realtime chat (send → WS broadcast → history).
// Prereq: identity (4001) + api (4002) + realtime (4003) running, demo data seeded.
// Run: node scripts/smoke-chat.mjs
import { io } from 'socket.io-client';

const IDENTITY = 'http://localhost:4001/api';
const API = 'http://localhost:4002/api';
const REALTIME = 'http://localhost:4003';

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

const login = (email, password) => json(IDENTITY, '/auth/login', { method: 'POST', body: { email, password } });

function waitFor(socket, event, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`等待 "${event}" 超时 (${ms}ms)`)), ms);
    socket.once(event, (data) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

(async () => {
  console.log('1) 登录 demo（接收）与 林清越（发送）');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) 找「前端日常」的 chat 频道');
  const community = await json(API, '/communities/frontend');
  const chatChannel = (community.channels ?? []).find((c) => c.type === 'chat');
  assert(!!chatChannel, `存在 chat 频道（${chatChannel?.name}）`);

  console.log('3) demo 连 WebSocket 并订阅频道');
  const socket = io(REALTIME, { auth: { token: demo.accessToken }, transports: ['websocket'] });
  await waitFor(socket, 'ready', 6000);
  const ack = await socket.emitWithAck('subscribe:channel', chatChannel.id);
  assert(ack?.ok, `订阅 channel:${chatChannel.id}`);

  console.log('4) 挂监听，林清越发消息');
  const gotMsg = waitFor(socket, 'chat:message', 8000);
  const text = `你好，这是实时聊天测试 ${Math.floor(Date.now() / 1000)}`;
  const sent = await json(API, `/channels/${chatChannel.id}/messages`, {
    token: linqy.accessToken,
    method: 'POST',
    body: { content: text },
  });

  console.log('5) 等待实时消息抵达…');
  const msg = await gotMsg;
  assert(msg.content === text, '收到的消息内容匹配');
  assert(msg.author?.displayName === '林清越', '发送者为林清越');
  assert(msg.id === sent.id, '消息 id 与发送响应一致');

  console.log('6) 历史接口能查到该消息');
  const history = await json(API, `/channels/${chatChannel.id}/messages`, { token: demo.accessToken });
  assert(history.items.some((m) => m.id === sent.id), '历史含该消息');

  console.log('\n✅ 实时聊天端到端验证通过');
  socket.close();
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ 聊天验证失败:', err.message);
  process.exit(1);
});
