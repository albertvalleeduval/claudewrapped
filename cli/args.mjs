// Command-line options.

/**
 * Parses argv into options. Invalid input sets `error` to a message for the
 * user instead of guessing.
 */
export function parseArgs(argv) {
  const a = { year: new Date().getFullYear(), open: true, port: 4517, dirs: [], merge: [], local: true, git: true, github: false };
  const fail = (msg) => {
    a.error ??= msg;
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const value = () => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) {
        fail(`${k} needs a value.`);
        return undefined;
      }
      i++;
      return v;
    };
    if (k === '-h' || k === '--help') a.help = true;
    else if (k === '-v' || k === '--version') a.version = true;
    else if (k === '--year') {
      const v = value();
      if (v === 'all') a.year = 'all';
      else if (/^\d{4}$/.test(v ?? '')) a.year = Number(v);
      else if (v !== undefined) fail(`--year takes a four-digit year or "all", not "${v}".`);
    } else if (k === '--dir' || k === '--claude-dir') {
      const v = value();
      if (v !== undefined) a.dirs.push(v);
    } else if (k === '--label') a.label = value();
    else if (k === '--export') a.export = value();
    else if (k === '--merge') {
      while (argv[i + 1] && !argv[i + 1].startsWith('--')) a.merge.push(argv[++i]);
      if (!a.merge.length) fail('--merge needs at least one file.');
    } else if (k === '--no-local') a.local = false;
    else if (k === '--no-git') a.git = false;
    else if (k === '--github') a.github = true;
    else if (k === '--no-github') a.github = false;
    else if (k === '--json') a.json = value();
    else if (k === '--no-open') a.open = false;
    else if (k === '--port') {
      const v = value();
      const n = Number(v);
      if (/^\d+$/.test(v ?? '') && n >= 1 && n <= 65535) a.port = n;
      else if (v !== undefined) fail(`--port takes a number from 1 to 65535, not "${v}".`);
    } else fail(`Unknown option: ${k}`);
  }
  return a;
}
