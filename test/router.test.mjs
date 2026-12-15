import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import newRouter from '../index.cjs';
import run from './suite.cjs';

test('CommonJS and default import expose the same factory', () => {
    const require = createRequire(import.meta.url);
    assert.equal(require('..'), newRouter);
    assert.equal(require('..').default, newRouter);
});

test('routing behavior', t => {
    t.diagnostic(run(newRouter) + ' checks');
});
