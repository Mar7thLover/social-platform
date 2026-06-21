// E2E smoke for search (Meilisearch). Prereq: api (4002) + Meili running, demo data seeded.
// Run: node scripts/smoke-search.mjs
const API = 'http://localhost:4002/api';

async function search(q) {
  const res = await fetch(`${API}/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) throw new Error(`/search?q=${q} -> ${res.status}: ${await res.text()}`);
  return res.json();
}
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

(async () => {
  console.log('1) 搜用户「林清越」');
  let r = await search('林清越');
  assert(
    r.actors.some((a) => a.username === 'linqy' && a.type === 'person'),
    '命中用户 林清越（person）',
  );

  console.log('2) 搜社区「前端日常」');
  r = await search('前端日常');
  assert(
    r.actors.some((a) => a.username === 'frontend' && a.type === 'community'),
    '命中社区 前端日常（community）',
  );

  console.log('3) 搜帖子内容「耶加雪菲」');
  r = await search('耶加雪菲');
  assert(r.posts.length > 0, `命中帖子（${r.posts.length} 条）`);

  console.log('4) 搜「胶片」（社区或帖子）');
  r = await search('胶片');
  assert(r.actors.length + r.posts.length > 0, '有结果');

  console.log('5) 空查询返回空');
  r = await search('   ');
  assert(r.actors.length === 0 && r.posts.length === 0, '空查询无结果');

  console.log('\n✅ 搜索端到端验证通过');
})().catch((err) => {
  console.error('\n❌ 搜索验证失败:', err.message);
  process.exit(1);
});
