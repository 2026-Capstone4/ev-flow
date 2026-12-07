import { View } from 'react-native'

type SummaryDividerProps = {
  /** 회색 · 색 바탕(갱신 알약) 위에서 켬. 테두리 회색은 연회색 바탕에 묻혀서 한 단계 진하게 그림 */
  isStrong?: boolean
}

/** 정보 칸 사이의 얇은 세로선. 가운데 점 대신 씀. 테두리와 같은 회색이라 글보다 뒤로 물러나 보임 */
export function SummaryDivider({ isStrong = false }: SummaryDividerProps) {
  return <View className={`h-3 w-px ${isStrong ? 'bg-text-secondary/30' : 'bg-border-default'}`} />
}
