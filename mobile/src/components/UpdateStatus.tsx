import { Fragment } from 'react'
import { View } from 'react-native'
import { SummaryDivider } from './SummaryDivider'
import { Text } from './Text'
import { useNow } from '@ev-flow/core/hooks/useNow'
import { getUpdateStatusParts } from '@ev-flow/core/lib/formatUpdatedAt'

type UpdateStatusProps = {
  /** 마지막 정상 데이터 기준 시각 */
  updatedAt: Date | null
  isError: boolean
  /** 켜면 같은 줄 옆 칸 높이에 맞춰 늘어나고 글자는 세로 가운데 (상태 이상 화면의 구 버튼 옆) */
  isStretched?: boolean
  /** 지도 위에 띄울 때 켬. 정상일 때 바탕을 다른 지도 위 요소(검색창 · 범례)와 같은 반투명 흰색으로 둠 */
  isOverMap?: boolean
}

/** 데이터 기준 시각 · 갱신 경과 알약. 갱신이 실패하면 경고 색 */
export function UpdateStatus({
  updatedAt,
  isError,
  isStretched = false,
  isOverMap = false,
}: UpdateStatusProps) {
  const now = useNow()
  const parts = getUpdateStatusParts(updatedAt, isError, now)
  // 보여 줄 기준 시각이 없으면 그리지 않음
  if (!parts) return null
  const bgClass = getBackgroundClass(isError, isOverMap)

  return (
    <View
      // 읽어 줄 때는 칸을 한 문장으로 이어 읽게 함
      accessible
      accessibilityLabel={parts.join(', ')}
      className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${
        isStretched ? 'self-stretch' : 'self-start'
      } ${bgClass}`}
    >
      {/* 칸 사이는 세로선. 알약 바탕 위라 진한 선(isStrong)을 씀 */}
      {parts.map((part, index) => (
        <Fragment key={part}>
          {index > 0 && <SummaryDivider isStrong />}
          <Text
            className={`font-medium text-xs ${isError ? 'text-status-warning' : 'text-text-secondary'}`}
          >
            {part}
          </Text>
        </Fragment>
      ))}
    </View>
  )
}

/** 갱신 상태 바탕색 */
function getBackgroundClass(isError: boolean, isOverMap: boolean) {
  // 갱신 실패 경고는 눈에 띄어야 해서 늘 불투명 경고 색
  if (isError) return 'bg-status-warning-bg'
  // 지도 위에선 지도가 바탕을 나눠 주니 흰색으로 띄움
  if (isOverMap) return 'bg-bg-page/90'
  // 흰 화면에선 회색으로 구분함
  return 'bg-bg-subtle'
}
