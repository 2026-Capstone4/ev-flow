import type { CaptureResult } from 'posthog-js'
import { afterEach, describe, expect, it } from 'vitest'
import { sanitize, toScreen, toScreenProperties } from './analytics'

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
    expect(toScreen('/map')).toBe('/map')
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

  it('탭 제목은 지우고, 세션 시작 주소 · 이전 화면 경로도 패턴으로 바꿈', () => {
    window.history.replaceState(null, '', '/stations/ME174012/route')
    const event = makeEvent('/stations/ME174012/route')
    event.properties.title = '망원역 공영주차장 길찾기 - EV Flow'
    event.properties.$session_entry_url = `${ORIGIN}/stations/ME174012?from=share`
    event.properties.$session_entry_pathname = '/stations/ME174012'
    event.properties.$prev_pageview_pathname = '/stations/ME174012'
    const result = sanitize(event)!
    expect(result.properties.title).toBeUndefined()
    expect(result.properties.$session_entry_url).toBe(`${ORIGIN}/stations/:stationId`)
    expect(result.properties.$session_entry_pathname).toBe('/stations/:stationId')
    expect(result.properties.$prev_pageview_pathname).toBe('/stations/:stationId')
  })

  it('직접 담은 충전소 ID는 그대로 둠', () => {
    const event = makeEvent('/stations/ME174012')
    event.properties.station_id = 'ME174012'
    expect(sanitize(event)!.properties.station_id).toBe('ME174012')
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

describe('toScreenProperties', () => {
  it('충전소 상세 · 길찾기는 station_id', () => {
    expect(toScreenProperties('/stations/ME174012', '')).toEqual({ station_id: 'ME174012' })
    expect(toScreenProperties('/stations/ME174012/route', '')).toEqual({ station_id: 'ME174012' })
  })

  it('휴게소 상세는 service_area_id', () => {
    expect(toScreenProperties('/service-areas/detail', '?id=%EC%95%88%EC%84%B1')).toEqual({
      service_area_id: '안성',
    })
  })

  it('다른 화면 · 검색 쿼리는 담지 않음', () => {
    expect(toScreenProperties('/search', '?q=집주소')).toEqual({})
    expect(toScreenProperties('/service-areas/detail', '')).toEqual({})
  })
})
