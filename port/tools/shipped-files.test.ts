import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { shippedPackageDirs, shippedPackages } from './shipped-files.ts';

// A built-in with one nested package, and the folders app-files.ts does not copy.
function builtin() {
	const root = mkdtempSync(join(tmpdir(), 'shipped-files-test-'));
	const extension = join(root, 'demo');
	mkdirSync(join(extension, 'server'), { recursive: true });
	writeFileSync(join(extension, 'package.json'), JSON.stringify({ dependencies: { 'top-dep': '1.0.0' } }));
	writeFileSync(join(extension, 'server/package.json'), JSON.stringify({ dependencies: { 'server-dep': '1.0.0' } }));
	for (const skipped of ['src', 'test', 'tests', 'test-workspace', 'node_modules', '.vscode']) {
		mkdirSync(join(extension, skipped, 'nested'), { recursive: true });
		writeFileSync(join(extension, skipped, 'nested/package.json'), '{}');
	}
	return { root, extension };
}

test('package dirs are the extension and its nested packages, not sources, tests or fixtures', () => {
	const { root, extension } = builtin();
	expect(shippedPackageDirs(extension).map(dir => relative(extension, dir))).toEqual(['', 'server']);
	rmSync(root, { recursive: true });
});

test('shipped packages include the dependencies of nested packages', () => {
	const { root, extension } = builtin();
	for (const [name, from] of [['top-dep', extension], ['server-dep', join(extension, 'server')]] as const) {
		mkdirSync(join(from, 'node_modules', name), { recursive: true });
		writeFileSync(join(from, 'node_modules', name, 'package.json'), '{}');
	}
	const packages = shippedPackages([extension]);
	expect(packages.has(realpathSync(join(extension, 'node_modules/top-dep')))).toBe(true);
	expect(packages.has(realpathSync(join(extension, 'server/node_modules/server-dep')))).toBe(true);
	rmSync(root, { recursive: true });
});
