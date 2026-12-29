import { ChevronDown } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Link } from 'react-router'
import appIcon from '@/assets/app-icon.png'
import screenDetail from '@/assets/landing/screen-detail.jpg'
import screenMap from '@/assets/landing/screen-map.jpg'
import screenRoute from '@/assets/landing/screen-route.jpg'
import screenServiceArea from '@/assets/landing/screen-service-area.jpg'
import { DepartureTimeDemo } from '@/components/landing/DepartureTimeDemo'
import { HeroMapBackground } from '@/components/landing/HeroMapBackground'
import { PhoneFrame } from '@/components/landing/PhoneFrame'
import { StoreBadge } from '@/components/landing/StoreBadge'
import { APP_STORE_URL, dismissAppInstallForToday, PLAY_STORE_URL } from '@/lib/appInstall'
import {
  MAP_PATH,
  OPERATOR_NAME,
  PRIVACY_PATH,
  SERVICE_NAME,
  SUPPORT_EMAIL,
  SUPPORT_PATH,
} from '@/lib/serviceInfo'

/** 첫 화면 PC에 두는 QR. 휴대폰 종류 이름 · 링크 · 화면 읽기 프로그램용 이름 */
const STORE_QR_CODES = [
  {
    label: 'iPhone',
    url: APP_STORE_URL,
    title: 'EV Flow App Store QR 코드',
    store: 'appStore',
    badgeClass: 'w-[156px]',
  },
  {
    label: 'Android',
    url: PLAY_STORE_URL,
    title: 'EV Flow Google Play QR 코드',
    store: 'googlePlay',
    badgeClass: 'w-[161px]',
  },
] as const

/**
 * 앱 화면 세 개. 설명은 문장마다 한 줄씩
 * cropClass는 휴대폰 폭에서 보여 줄 만큼의 비율. 글자나 목록 줄 중간에서 잘리지 않게 그림마다 맞춤
 */
const APP_SCREENS = [
  {
    title: '얼마나 기다릴지',
    lines: ['15분 후와 30분 후 혼잡도를 보여 드려요.', '예상 대기 시간도 함께 확인하세요.'],
    image: screenDetail,
    cropClass: 'aspect-[294/446]',
    alt: '충전소 상세 화면. 시간대별 혼잡 예측이 보여요',
  },
  {
    title: '어떻게 갈지',
    lines: [
      '경로와 걸리는 시간을 먼저 보여 드려요.',
      '안내는 네이버 지도나 카카오맵으로 이어져요.',
    ],
    image: screenRoute,
    cropClass: 'aspect-[294/462]',
    alt: '길찾기 화면. 지도 위에 충전소까지 가는 경로가 보여요',
  },
  {
    title: '휴게소에 자리가 있는지',
    lines: ['전국 고속도로 휴게소의 충전기 현황이에요.', '가까운순, 노선별, 지역별로 찾아보세요.'],
    image: screenServiceArea,
    cropClass: 'aspect-[294/446]',
    alt: '고속도로 휴게소 화면. 노선별 휴게소 목록이 보여요',
  },
]

/** 묻고 답하기. 답은 문장마다 한 줄씩 */
const FAQ_ITEMS = [
  {
    question: '예측이 실제와 다를 수 있나요?',
    lines: [
      '네, 과거 이용 기록으로 계산한 예측값이에요.',
      '그날의 상황에 따라 실제와 다를 수 있어요.',
    ],
  },
  {
    question: '위치 권한을 꼭 허용해야 하나요?',
    lines: ['허용하지 않아도 쓸 수 있어요.', '거부하면 서울 합정역 근처를 기준으로 추천해요.'],
  },
  {
    question: '충전기 상태는 어디에서 가져오나요?',
    lines: [
      '한국환경공단의 공공 데이터를 받아 보여 드려요.',
      '데이터가 늦게 바뀌면 현장과 다를 수 있어요.',
    ],
  },
]

const FOOTER_LINKS = [
  { to: MAP_PATH, label: '웹 지도' },
  { to: SUPPORT_PATH, label: '고객 지원' },
  { to: PRIVACY_PATH, label: '개인정보 처리방침' },
  { to: '/more/data-sources', label: '데이터 출처' },
]

const H2_CLASS = 'text-[26px] leading-[1.3] font-bold tracking-[-0.025em] lg:text-[34px]'
const WEB_MAP_LINK_CLASS =
  'inline-flex min-h-12 items-center text-[16px] underline decoration-[1.5px] underline-offset-4'

/**
 * 지도 링크를 누르면 오늘은 설치 권유 카드(AppInstallSheet)를 띄우지 않게 기록함
 * 설치 안내를 보고도 웹을 고른 사람이라, 지도의 "지금은 웹으로 볼게요"를 누른 것과 같게 봄
 */
const handleLinkClick = (to: string) => {
  // 고객 지원 · 처리방침 등은 지도가 아니라서 기록하지 않음
  if (to === MAP_PATH) dismissAppInstallForToday()
}

// 문장마다 줄을 바꿔 그림
function Lines({ lines }: { lines: string[] }) {
  return lines.map((line, i) => (
    <span key={line}>
      {i > 0 && <br />}
      {line}
    </span>
  ))
}

/**
 * 웹 첫 화면(/). 앱 설치를 안내하고, 웹 지도는 /map 링크로 보냄
 * 1024px(lg)부터 PC 모양: QR 코드 + 배지. 그보다 좁으면 스토어 배지만 보임
 * 글을 바꾸면 검색엔진용 본문(scripts/prerender-pages.mjs LANDING_BODY)도 같이 고침
 */
export function LandingPage() {
  return (
    <div className="bg-bg-page break-keep text-text-primary">
      <header className="relative overflow-hidden bg-bg-map px-5 lg:h-[760px] lg:px-6">
        <HeroMapBackground />
        {/* 글자 뒤 지도를 옅게 덮음. 휴대폰은 위에서 아래로, PC는 왼쪽에서 오른쪽으로 */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,#e8ece4_0,rgba(232,236,228,0.96)_300px,rgba(232,236,228,0)_440px)] lg:bg-[linear-gradient(90deg,#e8ece4_0,rgba(232,236,228,0.94)_38%,rgba(232,236,228,0)_62%)]"
        />
        {/* 메뉴 뒤를 지나는 길이 글자와 겹치지 않게 헤더 부분만 흐리게 함. 아래로 갈수록 옅어져 경계가 안 보임 */}
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-[140px] bg-[linear-gradient(180deg,rgba(232,236,228,0.9)_60%,rgba(232,236,228,0))] mask-[linear-gradient(180deg,#000_60%,transparent)] backdrop-blur-md"
        />
        <div className="relative mx-auto max-w-[1120px] lg:h-full">
          <nav aria-label="주요 메뉴" className="flex h-16 items-center justify-between lg:h-20">
            <Link to="/" className="flex items-center gap-2.5 text-[18px] font-bold lg:text-[20px]">
              <img src={appIcon} alt="" className="size-8 rounded-[9px] lg:size-9" />
              {SERVICE_NAME}
            </Link>
            {/* PC 메뉴는 글자 둘레 여백(14px)만큼 바깥으로 밀어 글자 끝을 본문 오른쪽 끝에 맞춤 */}
            <div className="flex gap-1.5 lg:-mr-3.5 lg:gap-2">
              {FOOTER_LINKS.slice(0, 2).map(({ to, label }) => (
                // 휴대폰에서는 흰 알약 버튼으로 보임. 알약은 40px이고, 누르는 영역은 바깥 링크의 44px
                <Link
                  key={to}
                  to={to}
                  onClick={() => handleLinkClick(to)}
                  className="group flex h-11 items-center lg:h-12"
                >
                  <span className="flex h-10 items-center rounded-full bg-white px-3 text-[16px] font-semibold shadow-[0_1px_4px_rgba(0,0,0,0.12)] group-active:bg-bg-subtle lg:h-full lg:rounded-md lg:bg-transparent lg:px-3.5 lg:shadow-none lg:group-hover:bg-black/5">
                    {label}
                  </span>
                </Link>
              ))}
            </div>
          </nav>

          <div className="pt-7 lg:w-[540px] lg:pt-16">
            <h1 className="text-[34px] leading-[1.22] font-bold tracking-[-0.03em] lg:text-[44px] xl:text-[52px]">
              도착할 때 덜 붐빌
              <br />
              충전소를 찾아 드려요
            </h1>
            <p className="mt-3.5 text-[16px] leading-[1.65] text-pretty text-[#4b5563] lg:mt-5 lg:text-[18px]">
              지금 비어 있는 곳만 보여 주지 않아요.
              <br />
              15분, 30분 후 혼잡도를 예측해 3곳을 추천해요.
            </p>

            {/* PC: 휴대폰으로 찍는 QR과 배지 */}
            <div className="mt-9 hidden lg:block">
              <div className="flex gap-5">
                {STORE_QR_CODES.map(({ label, url, title, store, badgeClass }) => (
                  <div key={label} className="flex w-[172px] flex-col items-center">
                    <div className="flex w-full flex-col items-center gap-1 rounded-lg bg-white p-3.5">
                      <QRCodeSVG value={url} size={144} marginSize={2} title={title} />
                      <span className="text-[16px] font-bold">{label}</span>
                    </div>
                    <div className="mt-3.5">
                      <StoreBadge store={store} className={badgeClass} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[14px] text-[#4b5563]">
                휴대폰 카메라로 QR 코드를 찍으면 스토어가 열려요.
              </p>
            </div>

            {/* 휴대폰: 배지 두 개와 웹 지도 링크 */}
            <div className="mt-6 max-w-[350px] lg:hidden">
              <div className="flex gap-5">
                <StoreBadge store="appStore" className="flex-[162]" />
                <StoreBadge store="googlePlay" className="flex-[168]" />
              </div>
              <div className="text-center">
                <Link
                  to={MAP_PATH}
                  onClick={() => handleLinkClick(MAP_PATH)}
                  className={`font-semibold ${WEB_MAP_LINK_CLASS}`}
                >
                  설치 없이 웹 지도 보기
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-6 h-[400px] overflow-hidden lg:mt-0 lg:h-auto lg:overflow-visible">
            <PhoneFrame
              image={screenMap}
              alt="EV Flow 앱 지도 화면. 충전소마다 사용 가능한 충전기 수가 보이고 아래에 추천 충전소가 나와요"
              className="mx-auto w-[250px] shadow-[0_8px_24px_rgba(0,0,0,0.18)] lg:absolute lg:top-[104px] lg:right-0 lg:w-[290px] xl:right-[92px] xl:w-[330px]"
            />
          </div>
        </div>
      </header>

      <main>
        <DepartureTimeDemo />

        <section className="bg-bg-subtle px-5 py-20 lg:px-6 lg:pt-[120px] lg:pb-0">
          <div className="mx-auto max-w-[1120px]">
            <h2 className={H2_CLASS}>
              {/* 좁은 화면에서 이 묶음 사이에서만 줄이 바뀌게 함 */}
              <span className="inline-block">충전하러 가기 전에</span>{' '}
              <span className="inline-block">확인하세요</span>
            </h2>
            <div className="mt-9 grid gap-14 lg:mt-14 lg:grid-cols-3 lg:gap-6 xl:gap-10">
              {APP_SCREENS.map(({ title, lines, image, alt, cropClass }) => (
                <div key={title}>
                  <h3 className="text-[20px] leading-[1.4] font-bold tracking-[-0.015em] lg:text-[22px]">
                    {title}
                  </h3>
                  <p className="mt-2 text-[16px] leading-[1.6] text-pretty text-[#4b5563]">
                    <Lines lines={lines} />
                  </p>
                  {/* 휴대폰 폭에서는 첫 화면 지도의 물색 판 끝에서, PC에서는 회색 구역 끝에서 잘림 */}
                  <div className="mt-6 overflow-hidden rounded-3xl bg-[#c5dff0] px-7 pt-7 lg:mt-8 lg:h-[430px] lg:rounded-none lg:bg-transparent lg:px-5 lg:pt-0">
                    <div
                      className={`mx-auto min-h-0 max-w-[294px] lg:aspect-auto lg:max-w-[307px] ${cropClass}`}
                    >
                      <PhoneFrame
                        image={image}
                        alt={alt}
                        lazy
                        className="shadow-[0_2px_12px_rgba(0,0,0,0.14)]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 py-20 lg:px-6 lg:py-[120px]">
          <div className="mx-auto max-w-[1120px] lg:grid lg:grid-cols-[240px_1fr] lg:gap-10 xl:grid-cols-[360px_1fr]">
            {/* PC에서는 제목 높이를 첫 질문 줄(72px) 가운데에 맞춤 */}
            <h2 className={`${H2_CLASS} lg:mt-3.5`}>자주 묻는 질문</h2>
            <div className="mt-5 border-t border-border-default lg:mt-0">
              {FAQ_ITEMS.map(({ question, lines }, i) => (
                <details
                  key={question}
                  open={i === 0}
                  className="group border-b border-border-default"
                >
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold lg:min-h-[72px] lg:text-[18px] [&::-webkit-details-marker]:hidden">
                    {question}
                    <ChevronDown
                      aria-hidden
                      size={20}
                      className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    />
                  </summary>
                  <p className="pb-6 text-[16px] leading-[1.6] text-pretty text-[#4b5563]">
                    <Lines lines={lines} />
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-brand-primary px-5 py-14 text-text-on-brand lg:px-6 lg:py-[72px]">
          <div className="mx-auto max-w-[1120px] lg:flex lg:items-center lg:justify-between lg:gap-10">
            <div>
              <h2 className={H2_CLASS}>
                <span className="inline-block">다음 충전은</span>{' '}
                <span className="inline-block">덜 기다려 보세요</span>
              </h2>
              <Link
                to={MAP_PATH}
                onClick={() => handleLinkClick(MAP_PATH)}
                className={`mt-1.5 ${WEB_MAP_LINK_CLASS}`}
              >
                설치 없이 웹 지도 보기
              </Link>
            </div>
            <div className="mt-6 flex items-center gap-4 lg:mt-0">
              <StoreBadge store="appStore" className="w-[143px] lg:w-[156px]" />
              <StoreBadge store="googlePlay" className="w-[148px] lg:w-[161px]" />
            </div>
          </div>
        </section>
      </main>

      <footer className="px-5 pt-7 pb-12 text-[14px] leading-[1.6] text-[#4b5563] lg:px-6 lg:pt-10 lg:pb-14">
        <div className="mx-auto max-w-[1120px] lg:flex lg:justify-between lg:gap-8">
          <p>
            {OPERATOR_NAME}가 만들고 운영해요.
            <br />
            문의 <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
          </p>
          <nav
            aria-label="안내 페이지"
            className="mt-3 flex flex-wrap gap-x-4 lg:mt-0 lg:gap-x-[22px]"
          >
            {FOOTER_LINKS.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                onClick={() => handleLinkClick(to)}
                className="flex min-h-11 items-center font-semibold text-text-primary"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  )
}
