import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";

import type { Plugin } from "vite";

const unquote = (s: string) => {
  const t = s.trim();
  const inner = t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1) : t;
  return inner.replace(/\\(["\\nt])/g, (_, c) =>
    c === "n" ? "\n" : c === "t" ? "\t" : c,
  );
};

function readMsgstr(content: string, id: string): string {
  const lines = content.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === `msgid "${id}"`);
  if (start === -1) return "";

  let i = start + 1;
  while ((lines[i] ?? "").trim().startsWith('"')) i++;

  const msgstrLine = lines[i];
  if (msgstrLine === undefined || !msgstrLine.startsWith("msgstr")) return "";

  let value = unquote(msgstrLine.slice("msgstr".length));
  i++;
  while (true) {
    const line = lines[i];
    if (line === undefined || !line.trim().startsWith('"')) break;
    value += unquote(line);
    i++;
  }
  return value.trim();
}

interface Options {
  srcDir?: string;
  outDir?: string;
  catalogName?: string;
  compiledName?: string;
  copyPo?: boolean;
  nameId?: string;
  flagId?: string;
}

export interface LanguageEntry {
  name: string;
  flag: string;
  id: string;
}

export function localesPlugin(options: Options = {}): Plugin {
  const {
    srcDir = "src/locales",
    outDir = "public/locales",
    catalogName = "messages.po",
    compiledName = "messages.json",
    copyPo = false,
    nameId = "!meta.languageName",
    flagId = "!meta.flag",
  } = options;

  let root = process.cwd();

  const generate = () => {
    const src = resolve(root, srcDir);
    const out = resolve(root, outDir);

    if (!existsSync(src)) {
      console.warn(`[locales] source directory not found: ${src}`);
      return;
    }

    mkdirSync(out, { recursive: true });
    const written = new Set<string>(["languages.json"]);

    const languages: LanguageEntry[] = [];

    for (const entry of readdirSync(src, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;

      const code = entry.name;
      const po = join(src, code, catalogName);
      const compiled = join(src, code, compiledName);
      if (!existsSync(po)) continue;

      if (copyPo) {
        copyFileSync(po, join(out, `${code}.po`));
        written.add(`${code}.po`);
      }

      if (!existsSync(compiled)) {
        console.warn(
          `[locales] ${code}: ${compiledName} not found (run lingui compile), skipped`,
        );
        continue;
      }

      const content = readFileSync(po, "utf8");
      const name = readMsgstr(content, nameId);
      const flag = readMsgstr(content, flagId);

      if (!name || !flag) {
        console.warn(
          `[locales] ${code}: missing language name or flag, left out of languages.json`,
        );
        continue;
      }

      const file = `${code}.json`;
      copyFileSync(compiled, join(out, file));
      written.add(file);
      languages.push({ name, flag, id: code });
    }

    languages.sort((a, b) => a.id.localeCompare(b.id));
    writeFileSync(
      join(out, "languages.json"),
      JSON.stringify(languages, null, 2) + "\n",
    );

    for (const name of readdirSync(out)) {
      if (!written.has(name)) rmSync(join(out, name), { force: true });
    }
  };

  return {
    name: "locales",

    configResolved(config) {
      root = config.root;
      generate();
    },

    configureServer(server) {
      const src = resolve(root, srcDir);
      server.watcher.add(src);

      const onChange = (path: string) => {
        if (/\.(po|json)$/.test(path) && resolve(path).startsWith(src))
          generate();
      };
      server.watcher.on("change", onChange);
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}
