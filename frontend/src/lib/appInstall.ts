/**
 * App Store Connect의 Apple ID 숫자 (앱 정보 > 일반 정보)
 * 앱이 출시되기 전에는 링크를 눌러도 App Store에서 앱을 찾지 못함
 */
export const APP_STORE_ID = '6838172836'

/** 웹에서 여는 App Store 앱 페이지. 아이폰에서는 App Store 앱으로 열림 */
export const APP_STORE_URL = `https://apps.apple.com/kr/app/id${APP_STORE_ID}`

/**
 * Play Console에 등록한 Android 패키지 이름
 * 앱이 Play에 정식 공개되기 전에는 테스터가 아닌 사람이 링크를 열면 앱을 찾지 못함
 */
export const PLAY_STORE_PACKAGE = 'app.evflowkr.evflow'

/** 웹에서 여는 Play 스토어 앱 페이지. 안드로이드에서는 Play 스토어 앱으로 열림 */
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`

/** 이 기기에서 앱을 받을 곳. 링크와 버튼 문구에 쓸 스토어 이름을 함께 둠 */
export type AppInstallTarget = {
  url: string
  storeName: '앱스토어' | 'Play 스토어'
}

/**
 * 앱 안내를 닫은 날짜를 기기 저장소(localStorage)에 남기는 키
 * 날짜가 오늘이면 그날은 다시 띄우지 않음
 */
export const APP_INSTALL_DISMISSED_KEY = 'evflow:app-install-dismissed:v1'

/** 아이폰(아이팟 포함)에서 연 웹인지 확인함. iOS 앱은 아이폰 전용이라 아이패드는 넣지 않음 */
export function isIPhone(userAgent: string = navigator.userAgent) {
  return /iPhone|iPod/.test(userAgent)
}

/** 안드로이드 휴대폰 · 태블릿에서 연 웹인지 확인함 */
export function isAndroid(userAgent: string = navigator.userAgent) {
  return /Android/.test(userAgent)
}

/** 오늘 날짜를 YYYY-MM-DD로 돌려줌. 기기 시간대 기준이라 자정이 지나면 다시 뜸 */
function getTodayText(now: Date = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** 오늘 이미 앱 안내를 닫았는지 확인함 */
export function hasDismissedAppInstallToday(now?: Date) {
  // 저장소가 막힌 브라우저는 localStorage에 손대는 순간 에러가 나서 try 안에서 꺼냄
  try {
    return localStorage.getItem(APP_INSTALL_DISMISSED_KEY) === getTodayText(now)
  } catch {
    // 읽지 못하면 닫은 적이 없는 것으로 보고 안내를 띄움
    return false
  }
}

/** 앱 안내를 오늘은 다시 띄우지 않도록 오늘 날짜를 기록함 */
export function dismissAppInstallForToday(now?: Date) {
  try {
    localStorage.setItem(APP_INSTALL_DISMISSED_KEY, getTodayText(now))
  } catch {
    // 저장하지 못하면 다음에 들어올 때 안내가 다시 뜰 뿐이라 그냥 넘어감
  }
}

/**
 * 지도 홈 앱으로 보기 칩을 X로 닫은 시각(ms)을 남기는 키
 * 위 안내 카드와 따로 둬서, 카드를 닫아도 칩은 계속 보이게 함
 */
export const APP_INSTALL_CHIP_HIDDEN_AT_KEY = 'evflow:app-install-chip-hidden-at:v1'

/** 칩을 닫으면 숨겨 두는 시간 (1일) */
export const APP_INSTALL_CHIP_HIDE_MS = 24 * 60 * 60 * 1000

/**
 * 이 기기에서 앱을 받을 곳을 돌려줌. 설치할 수 있는 앱이 없는 기기(컴퓨터 · 아이패드 등)면 null
 * 지도 홈 칩 · 첫 방문 설치 카드 · 더보기 앱 설치하기가 모두 이 값을 씀
 */
export function getAppInstallTarget(
  userAgent: string = navigator.userAgent,
): AppInstallTarget | null {
  // 아이폰이면 App Store로 보냄
  if (isIPhone(userAgent)) return { url: APP_STORE_URL, storeName: '앱스토어' }
  // 안드로이드면 Play 스토어로 보냄
  if (isAndroid(userAgent)) return { url: PLAY_STORE_URL, storeName: 'Play 스토어' }
  return null
}

/** 칩을 닫은 지 1일이 안 지났는지 확인함 */
export function isAppInstallChipHidden(now: number = Date.now()) {
  // 저장소가 막힌 브라우저는 읽는 순간 에러가 나서 try 안에서 꺼냄
  try {
    const hiddenAt = Number(localStorage.getItem(APP_INSTALL_CHIP_HIDDEN_AT_KEY))
    // 기록이 없거나 숫자가 아니면 닫은 적이 없는 것으로 봄
    if (!hiddenAt) return false
    return now - hiddenAt < APP_INSTALL_CHIP_HIDE_MS
  } catch {
    // 읽지 못하면 칩을 띄움
    return false
  }
}

/** 칩을 지금부터 1일 동안 숨기도록 닫은 시각을 기록함 */
export function hideAppInstallChip(now: number = Date.now()) {
  try {
    localStorage.setItem(APP_INSTALL_CHIP_HIDDEN_AT_KEY, String(now))
  } catch {
    // 저장하지 못하면 다음에 들어올 때 칩이 다시 뜰 뿐이라 그냥 넘어감
  }
}
