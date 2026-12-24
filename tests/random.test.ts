import test from 'node:test'
import assert from 'node:assert/strict'
import { random } from '../src/sim/random.ts'
test('random stream resumes from JSON including seed zero', () => {
  const a = { seed: 0 }
  random(a)
  const b = JSON.parse(JSON.stringify(a))
  for (let n = 0; n < 1000; n++) {
    const x = random(a)
    assert.equal(x, random(b))
    assert.ok(x >= 0 && x < 1)
  }
})
