import { test } from 'node:test'
import assert from 'node:assert'
import { createApp } from '../src/app.js'
import request from "supertest"

test("POST /register returns 400 and errors when password is invalid", async () => {
    const app = createApp();

    const response = await request(app)
        .post('/register')
        .send({
            email: 'user@example.com',
            password: 'short',
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
    assert.equal(response.body.errors.length > 0, true);
})

test("POST /register returns 201 and success when data is valid", async () => {
    const app = createApp();
    const response = await request(app)
        .post('/register')
        .send({
            email: 'newuser@example.com',
            password: 'Password123',
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.deepEqual(response.body.errors, []);
})


test('POST /register returns 400 when email is already registered', async () => {
  const app = createApp();

  // 1. First HTTP Request: Register Alice successfully
  const firstResponse = await request(app)
    .post('/register')
    .send({
      email: 'alice@example.com',
      password: 'Password123',
    });
    
  assert.equal(firstResponse.status, 201);

  const secondResponse = await request(app)
    .post('/register')
    .send({
      email: 'alice@example.com',
      password: 'Password123',
    });

  assert.equal(secondResponse.status, 400);
  assert.equal(secondResponse.body.success, false);
  assert.deepEqual(secondResponse.body.errors, ['Email is already registered']);
});