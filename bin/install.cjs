#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const { name, version } = require('../package.json');

const targets = {
  agents: '.agents',
  claude: '.claude',
  cursor: '.cursor',
  opencode: '.opencode',
  pi: '.pi',
};
const args = process.argv.slice(2);
const tool = args[0] ?? 'agents';
if (tool === '--version') {
  console.log(version);
} else if (tool === '--help' || args.length > 1 || !Object.hasOwn(targets, tool)) {
  console.log('Usage: npx ' + name + ' [' + Object.keys(targets).join('|') + ']');
  if (tool !== '--help') process.exitCode = 1;
} else {
  const root = path.resolve(__dirname, '..');
  const parent = path.resolve(targets[tool], 'skills');
  const dest = path.join(parent, 'karpathy-llm-wiki');
  fs.mkdirSync(parent, { recursive: true });
  try {
    fs.mkdirSync(dest);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.error('Already exists: ' + dest + '. Move it aside before reinstalling.');
    process.exit(1);
  }
  try {
    for (const item of ['SKILL.md', 'references', 'scripts/check_evidence.py', 'LICENSE']) {
      fs.cpSync(path.join(root, item), path.join(dest, item), { recursive: true });
    }
    console.log('Installed ' + name + '@' + version + ' in ' + dest);
  } catch (error) {
    fs.rmSync(dest, { recursive: true, force: true });
    throw error;
  }
}
