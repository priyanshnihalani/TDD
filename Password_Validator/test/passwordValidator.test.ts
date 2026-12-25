import { test } from "node:test"
import assert from "node:assert/strict"
import { validatePassword } from "../src/index.js"

test("fails when password is less than 8 characters", () => {
    const result = validatePassword("Short1");
    assert.equal(result?.isValid, false)
    assert.deepEqual(result.errors, ['Password must be at least 8 characters long']);
})

test('fails when password does not contain at least one number', () => {
  const result = validatePassword('Abcdefgh');
  assert.equal(result?.isValid, false);
  assert.deepEqual(result.errors, ['Password must contain at least one number']);
});


test('fails when password does not contain at least one uppercase letter A-Z', () => {
  const result = validatePassword('abcdefgh1');
  assert.equal(result?.isValid, false);
  assert.deepEqual(result.errors, ['Password should contain at least one uppercase letter']);
});

test('passes when password meets all requirements', () => {
  const result = validatePassword('Password123');
  assert.equal(result?.isValid, true);
  assert.deepEqual(result.errors, []);
});