import { QRCodeSVG } from 'qrcode.react'
import { useLocation } from 'react-router'
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/appInstall'

/** QR 코드 두 개를 나란히 그릴 순서. 휴대폰 종류 이름 · 링크 · 화면 읽기 프로그램용 이름 */
const STORE_QR_CODES = [
  { label: 'iPhone', url: APP_STORE_URL, title: 'EV Flow App Store QR 코드' },
  { label: 'Android', url: PLAY_STORE_URL, title: 'EV Flow Play 스토어 QR 코드' },
]

/**
 * 컴퓨터로 웹을 열었을 때 오른쪽 아래에 두는 앱 설치 QR 안내
 * 휴대폰 종류를 알 수 없어서 App Store · Play 스토어 QR을 나란히 보여 줌
 * 화면이 넓을 때(lg, 1024px 이상)만 보이고, 휴대폰 화면 폭에서는 숨김
 */
export function AppInstallQrCard() {
  const { pathname } = useLocation()

  // 첫 화면(/)은 설치 안내 페이지라 QR이 이미 있어서 띄우지 않음
  if (pathname === '/') return null

  // 운영자 화면(/admin, /admin/login 등)은 사용자용 안내가 필요 없어서 띄우지 않음
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return null
  }

  return (
    <aside
      aria-label="앱 설치 안내"
      className="fixed right-6 bottom-6 z-40 hidden w-[300px] flex-col items-center gap-3 rounded-lg bg-bg-page p-5 text-center shadow-[0_8px_24px_rgba(0,0,0,0.12)] lg:flex"
    >
      <p className="text-[16px] font-bold text-text-primary">휴대폰으로 EV Flow 앱 받기</p>
      <div className="flex gap-4">
        {STORE_QR_CODES.map((qrCode) => (
          <div key={qrCode.label} className="flex flex-col items-center gap-1.5">
            <QRCodeSVG value={qrCode.url} size={116} marginSize={1} title={qrCode.title} />
            <span className="text-[14px] font-semibold text-text-primary">{qrCode.label}</span>
          </div>
        ))}
      </div>
      <p className="text-[14px] leading-relaxed text-text-secondary">
        휴대폰 카메라로 QR 코드를 찍어 주세요.
      </p>
    </aside>
  )
}
