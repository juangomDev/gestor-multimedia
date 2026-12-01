// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC_ROOT = path.resolve(process.cwd(), 'src');

function collectFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, acc);
    } else if (entry.isFile()) {
      acc.push(full);
    }
  }
  return acc;
}

describe('Architecture & Security Boundaries (gestor-multimedia v3)', () => {
  const allSrcFiles = collectFiles(SRC_ROOT);
  const manualProdFiles = allSrcFiles.filter(
    (f) => !f.endsWith('.test.ts') && !f.endsWith('.test.tsx') && !f.endsWith('api.generated.ts')
  );

  it('mantiene 0 archivos manuales de producción por encima de 300 LOC', () => {
    const violations: string[] = [];
    for (const file of manualProdFiles) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).length;
      if (lines > 300) {
        violations.push(`${path.relative(SRC_ROOT, file)}: ${lines} LOC`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('mantiene src/core/ libre de imports de React, features/, components/ o context/', () => {
    const coreFiles = manualProdFiles.filter((f) =>
      path.relative(SRC_ROOT, f).replace(/\\/g, '/').startsWith('core/')
    );
    const forbidden =
      /from\s+['"](?:react|react-dom|react-router|(?:\.\.\/)+(?:features|components|context)\/)/;
    const violations: string[] = [];
    for (const file of coreFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (forbidden.test(content)) {
        violations.push(path.relative(SRC_ROOT, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('garantiza política Zero-Secret: sin boveda_keep_alive_auth ni contraseñas/tokens en localStorage', () => {
    const violations: string[] = [];
    for (const file of manualProdFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('sessionKeepAliveStorage') || content.includes('rememberMe')) {
        violations.push(`${path.relative(SRC_ROOT, file)} (keep-alive / rememberMe)`);
      }
      if (/localStorage\.setItem\([^)]*(?:token|password|secret|refresh)/i.test(content)) {
        violations.push(`${path.relative(SRC_ROOT, file)} (localStorage secret)`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('impide anidamiento HTML5 inválido <Link><Button> o <a><Button> y tokens CSS indefinidos', () => {
    const nestedViolations: string[] = [];
    const cssViolations: string[] = [];
    for (const file of manualProdFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (file.endsWith('.tsx')) {
        if (/<(?:Link|a)\b[^>]*>(?:(?!(?:<\/(?:Link|a)>)).){0,300}<Button\b/s.test(content)) {
          nestedViolations.push(path.relative(SRC_ROOT, file));
        }
      }
      if (file.endsWith('.css')) {
        if (/var\(--ease-out\)/.test(content)) {
          cssViolations.push(path.relative(SRC_ROOT, file));
        }
      }
    }
    expect(nestedViolations).toEqual([]);
    expect(cssViolations).toEqual([]);
  });
});
