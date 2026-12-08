// Command-line options.

export function parseArgs(argv) {
  const a = { year: new Date().getFullYear(), open: true, port: 4517, dirs: [], merge: [], local: true, git: true, github: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = () => argv[++i];
    if (k === '-h' || k === '--help') a.help = true;
    else if (k === '-v' || k === '--version') a.version = true;
    else if (k === '--year') {
      const v = next();
      a.year = v === 'all' ? 'all' : Number(v);
    } else if (k === '--dir' || k === '--claude-dir') a.dirs.push(next());
    else if (k === '--label') a.label = next();
    else if (k === '--export') a.export = next();
    else if (k === '--merge') {
      while (argv[i + 1] && !argv[i + 1].startsWith('--')) a.merge.push(argv[++i]);
    } else if (k === '--no-local') a.local = false;
    else if (k === '--no-git') a.git = false;
    else if (k === '--github') a.github = true;
    else if (k === '--no-github') a.github = false;
    else if (k === '--json') a.json = next();
    else if (k === '--no-open') a.open = false;
    else if (k === '--port') a.port = Number(next());
    else {
      console.error(`Unknown option: ${k}`);
      a.help = true;
    }
  }
  return a;
}
