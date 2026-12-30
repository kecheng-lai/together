// Run from the repository root. Credentials stay in Wrangler or the CI secret store.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const git = (...args) => execFileSync('git', args, { encoding:'utf8' }).trim();
const wrangler = (...args) => execFileSync('wrangler', args, { stdio:'inherit' });
const commit = git('rev-parse','HEAD');
const assertCurrent = () => {
  if (git('status','--porcelain') || git('rev-parse','HEAD') !== commit ||
      git('ls-remote','origin','refs/heads/main').split(/\s/)[0] !== commit) {
    throw Error('Publish a clean checkout of the current GitHub main commit only.');
  }
};
assertCurrent();
console.log('Publishing', commit);
const config = JSON.parse(readFileSync('wrangler.jsonc','utf8'));
const binding = config.d1_databases[0];
if (config.name !== 'together-2027' || binding.binding !== 'DB' || binding.database_name !== 'together-2027-lights')
  throw Error('Unexpected deployment target');
const databases = JSON.parse(execFileSync('wrangler',['d1','list','--json'],{encoding:'utf8'}));
const matching = databases.filter(db => db.name === binding.database_name);
if (matching.length !== 1 || !matching[0].uuid) throw Error('Expected exactly one existing production database');
binding.database_id = matching[0].uuid;
const filename = '.wrangler-release-' + randomUUID() + '.jsonc';
const args = ['--config',filename];
writeFileSync(filename, JSON.stringify(config), { flag:'wx', mode:0o600 });
try {
  wrangler('deploy','--dry-run',...args);
  wrangler('d1','migrations','list','DB','--remote',...args);
  wrangler('d1','time-travel','info','DB',...args);
  assertCurrent();
  wrangler('d1','migrations','apply','DB','--remote',...args);
  assertCurrent();
  wrangler('deploy',...args,'--message','main ' + commit);
} finally {
  unlinkSync(filename);
}
execFileSync(process.execPath,['tools/verify-public.mjs'],{stdio:'inherit'});
