/** 첫 화면 뒤에 까는 지도 모양 그림. 실제 지도가 아니라 장식이라 화면 읽기 프로그램에는 숨김 */
export function HeroMapBackground() {
  return (
    <svg
      className="absolute inset-0 size-full"
      viewBox="0 0 1440 760"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <path d="M0 640C260 560 420 700 700 660S1120 560 1440 690V760H0Z" fill="#c5dff0" />
      <path d="M650 40l150-30 60 110-120 70-110-50Z" fill="#d3e5c8" />
      <path d="M1270 360l170-40v170l-130 20Z" fill="#d3e5c8" />
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="7">
        <path d="M540 0 700 240 660 480 780 660M820 0 780 180 900 330 880 640M1040 0 1010 200 1140 420 1100 600M1300 0 1250 210 1330 400 1290 620" />
        <path d="M440 330 700 240 1010 200 1250 210 1440 150M560 560 660 480 900 330 1140 420 1330 400 1440 440M880 520 1140 420" />
      </g>
      <g fill="none" strokeLinecap="round">
        <path d="M480 130 780 180 1010 200 1440 60" stroke="#f3d59a" strokeWidth="14" />
        <path d="M780 180 900 330 880 640 860 760" stroke="#f3d59a" strokeWidth="14" />
        <path d="M620 620C860 540 1140 560 1440 540" stroke="#fff" strokeWidth="16" />
      </g>
    </svg>
  )
}
