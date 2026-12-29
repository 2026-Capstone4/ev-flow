import appStoreBadge from '@/assets/landing/badge-app-store.svg'
import googlePlayBadge from '@/assets/landing/badge-google-play.png'
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/appInstall'

/** 스토어별 링크 · 공식 배지 그림. aspectClass는 배지에서 눈에 보이는 부분의 비율 */
const STORE_BADGES = {
  appStore: {
    url: APP_STORE_URL,
    image: appStoreBadge,
    alt: 'App Store에서 다운로드 하기',
    aspectClass: 'aspect-[162/50]',
  },
  // Google Play 공식 그림은 위아래에 투명 여백이 있어서, 보이는 부분만 남게 잘라야 App Store 배지와 높이가 맞음
  googlePlay: {
    url: PLAY_STORE_URL,
    image: googlePlayBadge,
    alt: 'Google Play에서 다운로드',
    aspectClass: 'aspect-[168/50]',
  },
}

type StoreBadgeProps = {
  store: keyof typeof STORE_BADGES
  /** 배지 폭. 높이는 비율대로 정해짐 (Apple 규칙: 높이 40px 이상, 배지 사이는 높이의 1/4 이상) */
  className: string
}

/** 스토어 앱 페이지로 가는 공식 배지. 색 · 모양은 바꾸지 않음 (Apple · Google 배지 규칙) */
export function StoreBadge({ store, className }: StoreBadgeProps) {
  const { url, image, alt, aspectClass } = STORE_BADGES[store]
  return (
    <a href={url} className={`block overflow-hidden ${aspectClass} ${className}`}>
      <img src={image} alt={alt} className="size-full object-cover" />
    </a>
  )
}
