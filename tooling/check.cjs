const { spawnSync } = require('child_process');

const isWin = process.platform === 'win32';
const steps = [
  { label: 'Type Check', args: ['run', 'type-check'] },
  { label: 'ESLint', args: ['run', 'lint'] },
  { label: 'Vitest Suite', args: ['test'] },
];

for (const step of steps) {
  console.log(`\n=== ${step.label} ===`);
  const res = isWin
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/c', 'npm', ...step.args], { stdio: 'inherit' })
    : spawnSync('npm', step.args, { stdio: 'inherit' });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log('\nAll checks passed.');
