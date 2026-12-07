import type { CaptureResult } from 'posthog-js'
import { afterEach, describe, expect, it } from 'vitest'
import { sanitize, toScreen } from './analytics'

const ORIGIN = window.location.origin

// 테스트용 이벤트. SDK가 실제로 붙이는 주소 속성 모양을 따름
function makeEvent(path: string): CaptureResult {
  return {
    uuid: 'test',
    event: '$pageview',
    properties: { $current_url: `${ORIGIN}${path}`, $pathname: path.split('?')[0] },
    $set_once: { $initial_current_url: `${ORIGIN}${path}`, $initial_pathname: path.split('?')[0] },
  }
}

afterEach(() => window.history.replaceState(null, '', '/'))

describe('toScreen', () => {
  it('충전소 ID는 패턴으로 바꿈', () => {
    expect(toScreen('/stations/ME174012')).toBe('/stations/:stationId')
    expect(toScreen('/stations/ME174012/route')).toBe('/stations/:stationId/route')
  })

  it('고정 경로는 그대로, 모르는 경로는 not_found', () => {
    expect(toScreen('/')).toBe('/')
    expect(toScreen('/service-areas/detail')).toBe('/service-areas/detail')
    expect(toScreen('/wp-admin')).toBe('/not_found')
  })

  it('운영자 화면은 null', () => {
    expect(toScreen('/admin')).toBeNull()
    expect(toScreen('/admin/collection')).toBeNull()
  })
})

describe('sanitize', () => {
  it('주소 속성의 충전소 ID · 쿼리를 지움', () => {
    window.history.replaceState(null, '', '/stations/ME174012')
    const result = sanitize(makeEvent('/stations/ME174012?from=search'))!
    expect(result.properties.$current_url).toBe(`${ORIGIN}/stations/:stationId`)
    expect(result.properties.$pathname).toBe('/stations/:stationId')
    expect(result.$set_once!.$initial_current_url).toBe(`${ORIGIN}/stations/:stationId`)
    expect(result.$set_once!.$initial_pathname).toBe('/stations/:stationId')
    expect(result.properties.$geoip_disable).toBe(true)
  })

  it('휴게소 상세의 쿼리도 지움', () => {
    window.history.replaceState(null, '', '/service-areas/detail?name=A')
    const result = sanitize(makeEvent('/service-areas/detail?name=A'))!
    expect(result.properties.$current_url).toBe(`${ORIGIN}/service-areas/detail`)
  })

  it('다른 사이트 주소(유입 경로)는 그대로 둠', () => {
    const event = makeEvent('/')
    event.properties.$referrer = 'https://www.google.com/search?q=ev'
    expect(sanitize(event)!.properties.$referrer).toBe('https://www.google.com/search?q=ev')
  })

  it('운영자 화면에서 생긴 이벤트는 버림', () => {
    window.history.replaceState(null, '', '/admin/collection')
    expect(sanitize(makeEvent('/admin/collection'))).toBeNull()
  })
})
