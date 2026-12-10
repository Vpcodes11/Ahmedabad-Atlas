// Resumable pipeline orchestrator: normalize → geocode → load, with a checkpoint file.
//   node scripts/ingest/run.mjs            run remaining steps
//   node scripts/ingest/run.mjs --restart  run all steps
//   node scripts/ingest/run.mjs --job check_sources
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
const STATE = 'data/real/state.json';
const jobs = JSON.parse(fs.readFileSync('config/schedules.json', 'utf8'));
const jobArg = process.argv.includes('--job') ? process.argv[process.argv.indexOf('--job') + 1] : null;
if (jobArg) {
  const j = jobs.jobs.find((x) => x.id === jobArg); if (!j) { console.error('unknown job', jobArg); process.exit(1); }
  for (const cmd of j.commands) execFileSync('node', cmd.split(' '), { stdio: 'inherit' });
  process.exit(0);
}
const researchHash = crypto.createHash('sha1');
for (const f of fs.readdirSync('data/real/research').filter((f) => f.endsWith('.jsonl')).sort()) researchHash.update(fs.readFileSync(`data/real/research/${f}`));
const h = researchHash.digest('hex');
let state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
if (process.argv.includes('--restart') || state.research_hash !== h) state = { research_hash: h, done: [] };
const steps = [['normalize', 'scripts/ingest/normalize.mjs'], ['geocode', 'scripts/ingest/geocode.mjs'], ['load', 'scripts/ingest/load.mjs']];
for (const [name, script] of steps) {
  if (state.done.includes(name)) { console.log(`✓ ${name} (checkpoint)`); continue; }
  console.log(`▶ ${name}`);
  execFileSync('node', [script], { stdio: 'inherit' });
  state.done.push(name); state[`${name}_at`] = new Date().toISOString();
  fs.writeFileSync(STATE, JSON.stringify(state, null, 1));
}
console.log('pipeline complete');
