import { useState } from 'react'

const CONGESTION = {
  free: { label: '여유', colorClass: 'text-[#15803d]' },
  normal: { label: '보통', colorClass: 'text-[#b45309]' },
  busy: { label: '혼잡', colorClass: 'text-[#b91c1c]' },
}

/** 한 충전소가 어떤 출발 시간에 갖는 값. rank는 추천 순서 (0이 첫 번째) */
type DemoResult = {
  rank: number
  congestion: keyof typeof CONGESTION
  waitText: string
  reason: string
}

const DEPARTURE_TIMES = ['지금 출발', '15분 후', '30분 후']

/** 추천이 바뀌는 모습을 보여 주는 예시. 실제 데이터가 아님. results는 DEPARTURE_TIMES와 같은 순서 */
const DEMO_STATIONS: { name: string; travelText: string; results: DemoResult[] }[] = [
  {
    name: '가장 가까운 충전소',
    travelText: '2분',
    results: [
      { rank: 0, congestion: 'free', waitText: '거의 없음', reason: '가장 가까운 충전소예요' },
      { rank: 1, congestion: 'normal', waitText: '5~10분', reason: '가깝지만 조금 기다려요' },
      { rank: 2, congestion: 'busy', waitText: '10~20분', reason: '가깝지만 오래 기다려요' },
    ],
  },
  {
    name: '조금 떨어진 충전소',
    travelText: '5분',
    results: [
      { rank: 1, congestion: 'free', waitText: '거의 없음', reason: '3분 더 걸려요' },
      { rank: 0, congestion: 'free', waitText: '거의 없음', reason: '3분 더 걸리지만 덜 붐벼요' },
      { rank: 0, congestion: 'free', waitText: '거의 없음', reason: '3분 더 걸리지만 덜 붐벼요' },
    ],
  },
  {
    name: '더 먼 충전소',
    travelText: '8분',
    results: [
      { rank: 2, congestion: 'normal', waitText: '0~5분', reason: '6분 더 걸려요' },
      { rank: 2, congestion: 'normal', waitText: '0~5분', reason: '6분 더 걸려요' },
      { rank: 1, congestion: 'free', waitText: '거의 없음', reason: '6분 더 걸리지만 덜 붐벼요' },
    ],
  },
]

/** 카드 높이 124 + 사이 18. 순서가 바뀌면 이 값만큼 위아래로 미끄러짐 */
const CARD_STEP_PX = 142

/** 출발 시간을 누르면 추천 순서가 바뀌는 예시 구역 */
export function DepartureTimeDemo() {
  const [timeIndex, setTimeIndex] = useState(0)

  return (
    <section className="px-5 py-20 lg:px-6 lg:py-[120px]">
      <div className="mx-auto max-w-[1120px] lg:grid lg:grid-cols-[1fr_420px] lg:items-center lg:gap-10 xl:grid-cols-[1fr_520px] xl:gap-20">
        <div>
          <h2 className="text-[26px] leading-[1.3] font-bold tracking-[-0.025em] lg:text-[34px]">
            출발 시간을 바꾸면
            <br />
            추천도 달라져요
          </h2>
          <p className="mt-3 text-[16px] leading-[1.65] text-pretty text-[#4b5563] lg:mt-[18px] lg:text-[18px]">
            가장 가까운 곳이 도착할 때는 붐빌&nbsp;수&nbsp;있어요.
            <br />
            이동 시간과 예상 대기 시간으로 순서를 정해요.
          </p>
          <div
            role="group"
            aria-label="출발 시간"
            className="mt-6 grid grid-cols-3 rounded-[16px] bg-bg-subtle p-[5px] lg:mt-8 lg:max-w-[400px]"
          >
            {DEPARTURE_TIMES.map((label, index) => (
              <button
                key={label}
                type="button"
                aria-pressed={index === timeIndex}
                onClick={() => setTimeIndex(index)}
                className={`h-[52px] cursor-pointer rounded-md text-[16px] transition-colors motion-reduce:transition-none ${
                  index === timeIndex
                    ? 'bg-white font-bold text-text-primary shadow-[0_1px_2px_rgba(0,0,0,0.1)]'
                    : 'font-semibold text-[#4b5563]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 lg:mt-0">
          <ol aria-live="polite" className="relative h-[408px]">
            {DEMO_STATIONS.map(({ name, travelText, results }) => {
              const { rank, congestion, waitText, reason } = results[timeIndex]
              const isTop = rank === 0
              return (
                <li
                  key={name}
                  style={{ transform: `translateY(${rank * CARD_STEP_PX}px)` }}
                  className={`absolute inset-x-0 top-0 grid h-[124px] grid-cols-[1fr_auto] content-center rounded-lg border bg-white px-[18px] transition-transform duration-[250ms] ease-out motion-reduce:transition-none lg:px-[22px] ${
                    // 1순위의 2px 테두리는 안쪽 1px 선을 더해 그림. 테두리를 두껍게 하면 글자가 1px 밀림
                    isTop
                      ? 'border-brand-primary inset-ring-1 inset-ring-brand-primary'
                      : 'border-border-default'
                  }`}
                >
                  <p className="text-[18px] leading-[1.6] font-bold">
                    {/* 카드는 위치만 옮기고 목록 순서는 그대로라, 화면 읽기 프로그램에는 순위를 글로 알려 줌 */}
                    <span className="sr-only">추천 {rank + 1}순위 </span>
                    {name}
                  </p>
                  <p
                    className={`self-center text-[16px] font-bold ${CONGESTION[congestion].colorClass}`}
                  >
                    {CONGESTION[congestion].label}
                  </p>
                  <p className="col-span-2 mt-0.5 flex items-center text-[16px] leading-[1.6]">
                    이동 {travelText}
                    <span aria-hidden className="mx-2.5 h-[13px] w-px bg-[#d1d5db]" />
                    대기 {waitText}
                  </p>
                  <p
                    className={`col-span-2 text-[14px] leading-[1.6] ${
                      isTop ? 'font-semibold text-brand-primary' : 'text-[#4b5563]'
                    }`}
                  >
                    {reason}
                  </p>
                </li>
              )
            })}
          </ol>
          <p className="mt-4 text-[14px] leading-[1.6] text-[#4b5563]">
            이해를 돕기 위한 예시예요.
            <br />
            실제 추천은 위치와 시간에 따라 달라요.
          </p>
        </div>
      </div>
    </section>
  )
}
