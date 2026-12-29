import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { APP_STORE_URL, hasDismissedAppInstallToday, PLAY_STORE_URL } from '@/lib/appInstall'
import { LandingPage } from '@/pages/LandingPage'

const renderPage = () =>
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  )

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('LandingPage', () => {
  it('스토어 배지와 웹 지도 링크가 맞는 주소로 감', () => {
    renderPage()
    for (const badge of screen.getAllByRole('link', { name: 'App Store에서 다운로드 하기' })) {
      expect(badge.getAttribute('href')).toBe(APP_STORE_URL)
    }
    for (const badge of screen.getAllByRole('link', { name: 'Google Play에서 다운로드' })) {
      expect(badge.getAttribute('href')).toBe(PLAY_STORE_URL)
    }
    for (const link of screen.getAllByRole('link', { name: '설치 없이 웹 지도 보기' })) {
      expect(link.getAttribute('href')).toBe('/map')
    }
  })

  it('지도 링크를 누르면 오늘은 설치 권유 카드를 안 띄우고, 다른 링크는 그대로임', () => {
    renderPage()
    fireEvent.click(screen.getAllByRole('link', { name: '고객 지원' })[0])
    expect(hasDismissedAppInstallToday()).toBe(false)

    fireEvent.click(screen.getAllByRole('link', { name: '설치 없이 웹 지도 보기' })[0])
    expect(hasDismissedAppInstallToday()).toBe(true)
  })

  it('출발 시간을 바꾸면 추천 1순위가 바뀜', () => {
    renderPage()
    const topStation = () => within(screen.getByText(/추천 1순위/).closest('li')!)
    expect(topStation().getByText(/가장 가까운 충전소$/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '30분 후' }))
    expect(topStation().getByText(/조금 떨어진 충전소$/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '30분 후' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
  })
})
