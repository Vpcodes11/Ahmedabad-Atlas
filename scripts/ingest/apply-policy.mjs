// Rewrites data/real/research/*.jsonl so committed research files carry no content from excluded sources.
// The original records are moved to data/real/quarantine/ (gitignored) so the change is reversible.
import fs from 'node:fs';
import path from 'node:path';
import { applyPolicy } from './policy.mjs';
const R = 'data/real/research', Q = 'data/real/quarantine';
fs.mkdirSync(Q, { recursive: true });
for (const f of fs.readdirSync(R).filter((f) => f.endsWith('.jsonl'))) {
  const rows = fs.readFileSync(path.join(R, f), 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
  const original = rows.map((r) => JSON.stringify(r));
  const removed = []; const st = applyPolicy(rows, removed);
  if (!removed.length) continue;
  fs.appendFileSync(path.join(Q, f), original.join('\n') + '\n');
  fs.writeFileSync(path.join(R, f), rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
  console.log(f, rows.length, 'kept', JSON.stringify(st));
}
