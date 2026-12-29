import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { qrMatrix } from '../js/qr.js';
// 아래 값은 OpenCV QRCodeDetector로 원문과 같게 읽히는 것을 확인한 행렬이다. 바뀌면 카메라로 다시 확인해야 한다.
const hash = m => createHash('sha256').update(m.map(r => r.join('')).join('')).digest('hex').slice(0, 16);
test('QR: 확인된 행렬과 같고, 너무 길면 거절한다', () => {
  const cases = [
    ['A', 21, '3f594cfc1843904d'],
    ['https://example.github.io/f45app/#/login/someone/f45-data/github_pat_' + '0aZ9_xY3'.repeat(10) + 'AB', 49, 'd10f0f9518a8e31f'],
    ['한글 테스트 ' + 'x'.repeat(230), 61, '1bf89e16d49aa00b'],
    ['v'.repeat(400), 77, 'd20b93ec8129a2e9'],
  ];
  for (const [text, size, want] of cases) { const m = qrMatrix(text); assert.equal(m.length, size); assert.equal(hash(m), want); }
  assert.throws(() => qrMatrix('x'.repeat(500)), /너무 깁니다/);
});
