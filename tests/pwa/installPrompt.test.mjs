import assert from 'node:assert/strict'
import test from 'node:test'
import { getDeviceType } from '../../src/lib/pwa/installPrompt.ts'

test('Windows Chrome is a computer', () => {
  assert.equal(
    getDeviceType({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    }),
    'computer',
  )
})

test('Android Chrome is mobile', () => {
  assert.equal(
    getDeviceType({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    }),
    'mobile',
  )
})

test('iPhone Safari is mobile', () => {
  assert.equal(
    getDeviceType({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    }),
    'mobile',
  )
})

test('iPad Safari in desktop mode is mobile', () => {
  assert.equal(
    getDeviceType({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    }),
    'mobile',
  )
})

test('userAgentData.mobile takes precedence when available', () => {
  assert.equal(
    getDeviceType({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      userAgentData: { mobile: false },
    }),
    'computer',
  )
})
