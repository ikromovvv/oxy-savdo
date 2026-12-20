import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'oxy-c-'));
process.chdir(TMP);
delete process.env.KV_REST_API_URL;
delete process.env.UPSTASH_REDIS_REST_URL;
const PROJECT = path.resolve(import.meta.dirname, '..');
const imp = (rel) => import(pathToFileURL(path.join(PROJECT, rel)).href);

const { safeUrl, cleanEarn } = await imp('lib/content.js');
const reviews = await imp('lib/reviewStore.js');
const chat = await imp('lib/chatStore.js');

test('havola: faqat https yoki sayt ichidagi yo\'l', () => {
  assert.equal(safeUrl('https://t.me/x'), 'https://t.me/x');
  assert.equal(safeUrl('/sotish'), '/sotish');
  for (const bad of ['javascript:alert(1)', '//evil.com', '/\\evil.com', 'http://x.com']) assert.equal(safeUrl(bad), '');
  assert.equal(cleanEarn({ cards: [{}, { title: 'A' }] }).cards.length, 1);
});

test('sharh: tasdiqlanmaguncha saytda ko\'rinmaydi, har kimdan bitta', async () => {
  const user = { steamid: '76561198000000001', name: 'Ali' };
  assert.equal(await reviews.addReview(user, { stars: 9, text: 'zo\'r' }), null);
  await reviews.addReview(user, { stars: 4, text: 'yaxshi' });
  await reviews.addReview(user, { stars: 5, text: 'juda yaxshi' });
  assert.equal((await reviews.listReviews()).length, 1);
  assert.equal((await reviews.publicReviews())[0].text, 'juda yaxshi'); // tasdiqsiz darhol chiqadi
  assert.equal(await reviews.hasReview(user.steamid), true);
  await reviews.moderateReview(user.steamid, 'hide');
  assert.equal((await reviews.publicReviews()).length, 0);
});

test('chat: foydalanuvchi faqat o\'z xabarini o\'chiradi, admin — istalganini', async () => {
  const id = '76561198000000002';
  const mine = (await chat.addMessage({ steamid: id }, { from: 'user', text: 'salom' })).message;
  const theirs = (await chat.addMessage({ steamid: id }, { from: 'admin', text: 'javob' })).message;
  assert.equal(await chat.deleteMessage(id, theirs.id, { ownOnly: true }), false);
  assert.equal(await chat.deleteMessage(id, mine.id, { ownOnly: true }), true);
  assert.deepEqual((await chat.getMessages(id)).ids, [theirs.id]);
  assert.equal(await chat.deleteMessage(id, theirs.id), true);
  assert.equal((await chat.getMessages(id)).messages.length, 0);
});

test('video: bo\'laklab saqlanadi, Range so\'rovi to\'g\'ri baytlarni qaytaradi', async () => {
  const { putPart, CHUNK } = await imp('lib/videoStore.js');
  const { GET } = await imp('app/api/video/[id]/route.js');
  const id = 'abcdef0123456789';
  const data = Buffer.alloc(CHUNK + 10, 1);
  data[CHUNK] = 7;
  await putPart(id, 0, data.subarray(0, CHUNK).toString('base64'));
  await putPart(id, 1, data.subarray(CHUNK).toString('base64'));
  await putPart(id, 'meta', JSON.stringify({ size: data.length, type: 'video/mp4' }));
  const res = await GET(new Request('http://x', { headers: { range: `bytes=${CHUNK}-` } }), { params: { id } });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), `bytes ${CHUNK}-${CHUNK + 9}/${CHUNK + 10}`);
  assert.equal(new Uint8Array(await res.arrayBuffer())[0], 7);
});
