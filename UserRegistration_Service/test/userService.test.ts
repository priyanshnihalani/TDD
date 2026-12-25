import { test, mock } from "node:test"
import assert from "node:assert"
import { registerUser } from "../src/index.js"

test('does not save user and returns errors if password is invalid', () => {
    const mockSave = mock.fn();
    const fakeRepo = { save: mockSave };

    const result = registerUser('user@example.com', 'short', fakeRepo);
    assert.equal(result.success, false);
    assert.equal(result.errors.length > 0, true);

    assert.equal(mockSave.mock.callCount(), 0);
})

test('saves user and returns success when password is valid', () => {
    // 1. ARRANGE
    const mockSave = mock.fn();
    const fakeRepo = { save: mockSave };
    const result = registerUser('user@example.com', 'Password123', fakeRepo);

    assert.equal(result.success, true);
    assert.deepEqual(result.errors, []);
   
    assert.equal(mockSave.mock.callCount(), 1);
    const savedData = mockSave?.mock?.calls[0]?.arguments[0];

    assert.deepEqual(savedData, {
        email: 'user@example.com',
        password: 'Password123',
    });

});

test('returns error and does not save if email is already registered', () => {
  let wasSaveCalled = false;

  const fakeRepo = {
    findByEmail: () => ({ id: '123', email: 'taken@example.com' }),
    save: () => { wasSaveCalled = true; }
  };

  const result = registerUser('taken@example.com', 'Password123', fakeRepo);

  assert.equal(result.success, false);
  assert.deepEqual(result.errors, ['Email is already registered']);

  assert.equal(wasSaveCalled, false);
});