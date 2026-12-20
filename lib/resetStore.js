// Sinov davridan keyin "0 dan boshlash": zaxira nusxa, so'ng savdolarni o'chirish va balanslarni nollash.
// Balans tarixi (wallet_txns) o'chirilmaydi — nollash unga alohida yozuv bo'lib tushadi.
import { promises as fs } from 'fs';
import path from 'path';
import { db, dbEnabled } from './db';
import { kvEnabled, kvGet, kvSet } from './kv';
import { ensureMigrations, listOrders } from './orderStore';
import { listSells } from './sellStore';

const file = (name) => path.join(process.cwd(), 'data', `${name}.json`);

async function readJson(name, fallback) {
  try {
    const raw = kvEnabled ? await kvGet(`oxy:${name}`) : await fs.readFile(file(name), 'utf8');
    return (typeof raw === 'string' ? JSON.parse(raw) : raw) || fallback;
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e; // o'qib bo'lmasa — davom etmaymiz (zaxirasiz o'chirmaslik uchun)
  }
}

async function writeJson(name, value) {
  if (kvEnabled) return kvSet(`oxy:${name}`, value);
  await fs.mkdir(path.dirname(file(name)), { recursive: true });
  return fs.writeFile(file(name), JSON.stringify(value, null, 2), 'utf8');
}

export async function snapshot() {
  const [orders, sells] = await Promise.all([listOrders(), listSells()]);
  let wallets;
  let walletTxns;
  if (dbEnabled) {
    await ensureMigrations();
    const sql = db();
    wallets = await sql`select steamid, balance from oxy.wallets`;
    walletTxns = await sql`select * from oxy.wallet_txns order by id`;
  } else {
    const data = await readJson('wallets', { wallets: {}, txns: [] });
    wallets = Object.entries(data.wallets).map(([steamid, w]) => ({ steamid, balance: w.balance }));
    walletTxns = data.txns;
  }
  return { at: new Date().toISOString(), orders, sells, wallets: [...wallets], walletTxns: [...walletTxns] };
}

export async function resetAll() {
  const stamp = Date.now();
  if (dbEnabled) {
    await ensureMigrations();
    await db().begin(async (tx) => {
      await tx`
        insert into oxy.wallet_txns (steamid, kind, amount, balance_after, provider, provider_txn_id, note)
        select steamid, 'reset', -balance, 0, 'wallet', 'reset:' || ${String(stamp)} || ':' || steamid, 'Admin: 0 dan boshlash'
        from oxy.wallets where balance <> 0`;
      await tx`update oxy.wallets set balance = 0, updated_at = now() where balance <> 0`;
      await tx`delete from oxy.orders`;
    });
  } else {
    const data = await readJson('wallets', { wallets: {}, txns: [], seq: 0 });
    for (const [steamid, w] of Object.entries(data.wallets)) {
      if (!w.balance) continue;
      data.seq = (data.seq || 0) + 1;
      data.txns.push({ id: data.seq, steamid, kind: 'reset', amount: -w.balance, balanceAfter: 0, ref: null, note: 'Admin: 0 dan boshlash', at: stamp, key: `reset:${stamp}:${steamid}` });
      w.balance = 0;
    }
    await writeJson('wallets', data);
    await writeJson('orders', []);
  }
  await writeJson('sells', []);
}
