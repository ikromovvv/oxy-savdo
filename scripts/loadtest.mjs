// Yuk sinovi (faqat GET, o'qish): node scripts/loadtest.mjs <baseUrl> [maxVU] [stageSec]
// Bosqichma-bosqich oshiradi (10 -> 25 -> 50 -> 100 -> maxVU). Xato ulushi 25% dan oshsa o'zi to'xtaydi.
// Hech narsa yozmaydi (POST yo'q): buyurtma, chat, to'lov sinalmaydi.
const base = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, '');
const maxVU = Number(process.argv[3] || 200);
const stageSec = Number(process.argv[4] || 20);

const PATHS = [
  ['/', 5],
  ['/skinlar', 3],
  ['/api/skins?availability=unlocked&limit=12&sort=count_desc', 6],
  ['/api/skins?availability=unlocked&limit=60&sort=price_desc', 3],
  ['/api/skins?availability=unlocked&limit=12&weaponType=knife&sort=count_desc', 2],
  ['/sotish', 1],
  ['/balans', 1],
];
const bag = PATHS.flatMap(([p, w]) => Array(w).fill(p));
const pickPath = () => bag[(Math.random() * bag.length) | 0];

const pct = (arr, p) => (arr.length ? arr[Math.min(arr.length - 1, Math.floor((p / 100) * arr.length))] : 0);

async function stage(vu, sec) {
  const end = Date.now() + sec * 1000;
  const lat = [];
  const byPath = {};
  let ok = 0, bad = 0, bytes = 0;
  const codes = {};
  async function worker() {
    while (Date.now() < end) {
      const path = pickPath();
      const t0 = performance.now();
      try {
        const r = await fetch(base + path, { headers: { 'user-agent': 'oxy-loadtest' }, signal: AbortSignal.timeout(20000) });
        const buf = await r.arrayBuffer();
        const ms = performance.now() - t0;
        bytes += buf.byteLength;
        codes[r.status] = (codes[r.status] || 0) + 1;
        if (r.status < 400) { ok += 1; lat.push(ms); (byPath[path] ||= []).push(ms); } else bad += 1;
      } catch {
        bad += 1;
        codes.ERR = (codes.ERR || 0) + 1;
      }
      await new Promise((r) => setTimeout(r, 200 + Math.random() * 600)); // odam kabi pauza
    }
  }
  await Promise.all(Array.from({ length: vu }, worker));
  lat.sort((a, b) => a - b);
  const total = ok + bad;
  return { vu, total, rps: +(total / sec).toFixed(1), errPct: +((bad / Math.max(1, total)) * 100).toFixed(1), p50: Math.round(pct(lat, 50)), p95: Math.round(pct(lat, 95)), p99: Math.round(pct(lat, 99)), max: Math.round(lat[lat.length - 1] || 0), mb: +(bytes / 1e6).toFixed(1), codes, byPath };
}

const steps = [10, 25, 50, 100, maxVU].filter((v, i, a) => v <= maxVU && a.indexOf(v) === i);
console.log(`Maqsad: ${base}  | bosqichlar: ${steps.join(' -> ')} VU, har biri ${stageSec}s\n`);
for (const vu of steps) {
  const r = await stage(vu, stageSec);
  console.log(`VU=${String(r.vu).padStart(3)}  so'rov=${String(r.total).padStart(5)}  rps=${String(r.rps).padStart(6)}  xato=${r.errPct}%  p50=${r.p50}ms  p95=${r.p95}ms  p99=${r.p99}ms  max=${r.max}ms  ${r.mb}MB  kodlar=${JSON.stringify(r.codes)}`);
  if (vu === steps[steps.length - 1]) {
    console.log('\nYo\'llar bo\'yicha p95 (oxirgi bosqich):');
    for (const [p, a] of Object.entries(r.byPath)) { a.sort((x, y) => x - y); console.log(`  ${String(Math.round(pct(a, 95))).padStart(6)}ms  n=${String(a.length).padStart(5)}  ${p}`); }
  }
  if (r.errPct > 25) { console.log('\nXato ulushi 25% dan oshdi — sinov to\'xtatildi.'); break; }
}
