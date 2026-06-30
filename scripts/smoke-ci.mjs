// Minimal end-to-end smoke test for CI and local verification.
// Covers: health → register → community → post → timeline → reaction.
//
// Prereq: identity (4001) + api (4002) running, migrations applied.
// Run:   node scripts/smoke-ci.mjs
// Env:   IDENTITY_URL, API_URL (optional overrides)

const IDENTITY = process.env.IDENTITY_URL ?? 'http://localhost:4001/api';
const API = process.env.API_URL ?? 'http://localhost:4002/api';
const SUFFIX = Date.now().toString(36);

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

async function waitForHealth(url, label, attempts = 45) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      const body = await res.json();
      if (res.ok && body.status === 'ok') {
        console.log(`  ✓ ${label} healthy`);
        return;
      }
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`${label} did not become healthy in time (${url})`);
}

(async () => {
  console.log('0) Wait for services');
  await waitForHealth(`${IDENTITY}/health`, 'identity');
  await waitForHealth(`${API}/health`, 'api');

  const username = `ci_${SUFFIX}`;
  const email = `ci_${SUFFIX}@example.com`;
  const password = 'ci-smoke-password-123';
  const slug = `ci-${SUFFIX}`;

  console.log('1) Register');
  const reg = await json(IDENTITY, '/auth/register', {
    method: 'POST',
    body: { username, email, password, displayName: 'CI Bot' },
  });
  const token = reg.accessToken;
  assert(typeof token === 'string', 'received access token');

  console.log('2) Session /me');
  const me = await json(IDENTITY, '/auth/me', { token });
  assert(me.actor.username === username, 'me returns correct actor');

  console.log('3) Create community');
  await json(API, '/communities', {
    token,
    method: 'POST',
    body: { slug, name: 'CI Community', description: 'automated smoke test' },
  });
  const community = await json(API, `/communities/${slug}`, { token });
  assert(community.joined === true, 'creator is joined');
  assert(community.channels?.length > 0, 'community has default channel');

  console.log('4) Create post');
  const post = await json(API, '/posts', {
    token,
    method: 'POST',
    body: { content: 'Hello from smoke-ci', communitySlug: slug, visibility: 'public' },
  });
  assert(post.id, 'post created');

  console.log('5) Community timeline');
  const timeline = await json(API, `/timeline/community/${slug}`, { token });
  assert(
    timeline.items.some((p) => p.id === post.id),
    'new post appears on community timeline',
  );

  console.log('6) Reaction');
  const reacted = await json(API, `/posts/${post.id}/reactions`, {
    token,
    method: 'POST',
    body: { emoji: '👍' },
  });
  assert(
    reacted.reactions?.some((r) => r.emoji === '👍' && r.me),
    'reaction recorded',
  );

  console.log('\n✅ smoke-ci passed');
})().catch((err) => {
  console.error('\n❌ smoke-ci failed:', err.message);
  process.exit(1);
});
