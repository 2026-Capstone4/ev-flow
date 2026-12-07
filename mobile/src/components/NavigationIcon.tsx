import { createLucideIcon } from 'lucide-react-native'

/**
 * 길찾기 아이콘. lucide 최신판(1.87.0)의 navigation 모양 (모서리 · 안쪽 꺾임이 둥근 화살촉)
 * 설치된 1.75.0의 Navigation은 뾰족한 다각형이라, 패키지를 올려 다른 아이콘까지 바뀌지 않게 이 아이콘 경로만 가져옴
 * 다른 lucide 아이콘처럼 size · strokeWidth · color를 그대로 받음 (lucide ISC 라이선스)
 */
export const NavigationIcon = createLucideIcon('navigation-rounded', [
  [
    'path',
    {
      d: 'M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z',
      key: 'navigation-rounded-path',
    },
  ],
])
