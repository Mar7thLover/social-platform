// End-to-end smoke test for direct messages (open thread → send → realtime → history → list).
// Prereq: identity (4001) + api (4002) + realtime (4003) running, demo data seeded.
// Run: node scripts/smoke-dm.mjs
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
  console.log('1) 登录 demo（发送）与 林清越（接收）');
  const demo = await login('demo@example.com', 'demo12345');
  const linqy = await login('linqy@example.com', 'password123');

  console.log('2) demo 与林清越开一个会话');
  const thread = await json(API, `/dm/with/${linqy.account.actor.id}`, { token: demo.accessToken });
  assert(thread.id && thread.other?.username === 'linqy', `会话已建立（对方=${thread.other.displayName}）`);

  console.log('3) 林清越连 WebSocket（监听自己的账号房间）');
  const socket = io(REALTIME, { auth: { token: linqy.accessToken }, transports: ['websocket'] });
  await waitFor(socket, 'ready', 6000);

  console.log('4) 挂监听，demo 发私信');
  const gotDm = waitFor(socket, 'dm:message', 8000);
  const text = `私信测试 ${Math.floor(Date.now() / 1000)}`;
  const sent = await json(API, `/dm/${thread.id}/messages`, {
    token: demo.accessToken,
    method: 'POST',
    body: { content: text },
  });

  console.log('5) 等待实时私信抵达林清越…');
  const msg = await gotDm;
  assert(msg.content === text, '林清越实时收到私信，内容匹配');
  assert(msg.threadId === thread.id, '会话 id 匹配');
  assert(msg.author?.username === 'demo', '发送者为 demo');

  console.log('6) 历史 + 会话列表');
  const history = await json(API, `/dm/${thread.id}/messages`, { token: linqy.accessToken });
  assert(history.items.some((m) => m.id === sent.id), '历史含该私信');
  const list = await json(API, '/dm', { token: linqy.accessToken });
  const t = list.items.find((x) => x.id === thread.id);
  assert(t && t.lastMessage?.content === text, '会话列表含该会话且预览正确');

  console.log('7) 不能私信自己');
  let blocked = false;
  try {
    await json(API, `/dm/with/${demo.account.actor.id}`, { token: demo.accessToken });
  } catch (e) {
    blocked = e.message.includes('400');
  }
  assert(blocked, '私信自己被拒绝');

  console.log('\n✅ 私聊 DM 端到端验证通过');
  socket.close();
  process.exit(0);
})().catch((err) => {
  console.error('\n❌ DM 验证失败:', err.message);
  process.exit(1);
});
