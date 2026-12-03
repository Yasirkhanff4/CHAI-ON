import assert from 'node:assert/strict'
import test from 'node:test'
import { waitForActiveWorker } from '../../src/lib/pwa/adminServiceWorker.ts'

function createWorker(state) {
  const listeners = new Set()

  return {
    state,
    addEventListener(type, listener) {
      if (type === 'statechange') listeners.add(listener)
    },
    removeEventListener(type, listener) {
      if (type === 'statechange') listeners.delete(listener)
    },
    emit() {
      for (const listener of [...listeners]) listener()
    },
  }
}

function activate(worker, registration) {
  registration.installing = null
  registration.waiting = null
  registration.active = worker
  worker.state = 'activated'
  worker.emit()
}

test('resolves immediately when the registration already has an activated worker', async () => {
  const worker = createWorker('activated')
  const registration = { active: worker, installing: null, waiting: null }

  assert.equal(await waitForActiveWorker(registration, 100), registration)
})

test('waits for an installing worker to activate', async () => {
  const worker = createWorker('installing')
  const registration = { active: null, installing: worker, waiting: null }

  const pending = waitForActiveWorker(registration, 500)

  worker.state = 'activating'
  worker.emit()
  activate(worker, registration)

  assert.equal(await pending, registration)
})

test('waits for a waiting worker to activate', async () => {
  const worker = createWorker('installed')
  const registration = { active: null, installing: null, waiting: worker }

  const pending = waitForActiveWorker(registration, 500)
  activate(worker, registration)

  assert.equal(await pending, registration)
})

test('rejects when every worker becomes redundant', async () => {
  const worker = createWorker('installing')
  const registration = { active: null, installing: worker, waiting: null }

  const pending = waitForActiveWorker(registration, 500)

  worker.state = 'redundant'
  worker.emit()

  await assert.rejects(pending, /redundant/i)
})

test('times out when no worker ever activates', async () => {
  const registration = { active: null, installing: null, waiting: null }

  await assert.rejects(waitForActiveWorker(registration, 25), /timed out/i)
})
