import { Check, X } from 'lucide-react'
import { useEffect } from 'react'
import appIcon from '@/assets/app-icon.png'
import type { AppInstallTarget } from '@/lib/appInstall'
import { SERVICE_NAME } from '@/lib/serviceInfo'

/** 웹에 없고 앱에만 있는 장점. 웹 동결(#245) 뒤 앱에만 들어간 화면 정리 · 휴게소 가까운순(#293) 기준 */
const APP_BENEFITS = [
  '화면이 더 깔끔하고 보기 쉬워졌어요',
  '고속도로에서 가까운 휴게소를 바로 찾아요',
  '새 기능을 앱에서 먼저 써 볼 수 있어요',
]

type AppInstallSheetProps = {
  /** 이 기기에서 앱을 받을 곳. 버튼 링크와 문구(앱스토어 · Play 스토어에서 설치)에 씀 */
  installTarget: AppInstallTarget
  /** X · "지금은 웹으로 볼게요" · Esc로 닫을 때 부름. 웹 첫 안내로 이어짐 */
  onClose: () => void
  /** 스토어 설치 버튼을 누를 때 부름. 링크 이동은 버튼이 직접 함 */
  onInstall: () => void
}

/** 아이폰 · 안드로이드로 웹에 들어온 사용자에게 앱 설치를 권하는 아래쪽 카드 */
export function AppInstallSheet({ installTarget, onClose, onInstall }: AppInstallSheetProps) {
  // Esc를 누르면 X와 같이 카드를 닫음
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-install-title"
        aria-describedby="app-install-benefits"
        className="relative flex w-full max-w-[398px] flex-col items-center gap-5 rounded-[20px] bg-bg-page px-6 pt-8 pb-5 shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
      >
        <button
          type="button"
          aria-label="닫기"
          onClick={onClose}
          className="absolute top-3 right-3 flex size-10 items-center justify-center text-text-secondary"
        >
          <X aria-hidden size={22} />
        </button>

        <div className="flex items-center gap-3">
          <img
            src={appIcon}
            alt=""
            className="size-14 rounded-[14px] border border-border-default"
          />
          <span className="text-[24px] font-extrabold text-brand-primary">{SERVICE_NAME}</span>
        </div>

        <div className="flex flex-col items-center gap-3">
          <p id="app-install-title" className="text-center text-[18px] font-bold text-text-primary">
            EV Flow는 앱에서 더 편해요
          </p>
          <ul id="app-install-benefits" className="flex flex-col gap-2">
            {APP_BENEFITS.map((benefit) => (
              <li
                key={benefit}
                className="flex items-center gap-2 text-[15px] font-medium text-text-secondary"
              >
                <Check
                  aria-hidden
                  size={18}
                  strokeWidth={2.6}
                  className="shrink-0 text-brand-primary"
                />
                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex w-full flex-col items-center gap-1">
          {/* 아이폰은 App Store로 감 (Safari · 카카오톡 브라우저 모두 App Store 앱이 열림), 안드로이드는 Play 스토어로 감 */}
          <a
            href={installTarget.url}
            onClick={onInstall}
            autoFocus
            className="flex w-full items-center justify-center rounded-full bg-brand-primary py-3.5 text-[16px] font-bold text-text-on-brand"
          >
            {installTarget.storeName}에서 설치
          </a>
          <button
            type="button"
            onClick={onClose}
            className="py-3 text-[14px] font-medium text-text-secondary"
          >
            지금은 웹으로 볼게요
          </button>
        </div>
      </div>
    </div>
  )
}
