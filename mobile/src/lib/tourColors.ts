/**
 * 첫 방문 안내 카드 색. 앱에만 있는 색이라 공용 토큰(core lib/theme.ts)에 넣지 않고 여기에 둠 (웹은 동결)
 * tailwind.config.js가 불러 tour-card · tour-ink 클래스를 만들고, 클래스를 못 쓰는 아이콘 색은 컴포넌트가 바로 가져다 씀
 */
export const TOUR_COLORS = {
  // 어두운 네이비 카드 바탕
  'tour-card': '#1d3163',
  // 카드 위 글자 · 아이콘 색. 흐린 글자 · 점 · 원은 tour-ink/숫자로 써서 한 색 계열로 맞춤
  'tour-ink': '#ffffff',
} as const
