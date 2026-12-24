import { X } from 'lucide-react'
import { useState } from 'react'
import appIcon from '@/assets/app-icon.png'
import { getAppInstallTarget, hideAppInstallChip, isAppInstallChipHidden } from '@/lib/appInstall'

/**
 * 지도 홈 갱신 시각 아래에 붙는 작은 앱 설치 칩
 * 설치할 수 있는 기기(아이폰 · 안드로이드)에서만 뜨고, X로 닫으면 1일 동안 숨김
 */
export function AppInstallChip() {
  const [installTarget] = useState(() => getAppInstallTarget())
  const [isHidden, setIsHidden] = useState(() => isAppInstallChipHidden())

  // 설치할 앱이 없는 기기이거나 닫은 지 1일이 안 됐으면 그리지 않음
  if (!installTarget || isHidden) return null

  /** X를 누르면 지금부터 1일 동안 숨김 */
  const handleHide = () => {
    hideAppInstallChip()
    setIsHidden(true)
  }

  return (
    <div className="inline-flex shrink-0 items-center rounded-full bg-bg-page text-xs font-medium text-text-primary shadow-[0_2px_8px_rgba(0,0,0,0.12)]">
      {/* 아이폰은 App Store, 안드로이드는 Play 스토어로 감 */}
      <a
        href={installTarget.url}
        className="inline-flex items-center gap-1.5 py-1.5 pl-2 active:opacity-80"
      >
        <img src={appIcon} alt="" className="size-4 rounded-[4px]" />
        앱으로 보기
      </a>
      <button
        type="button"
        aria-label="앱으로 보기 닫기"
        onClick={handleHide}
        className="flex items-center self-stretch pr-2.5 pl-1.5 text-text-secondary active:opacity-80"
      >
        <X aria-hidden size={14} strokeWidth={2.4} />
      </button>
    </div>
  )
}
