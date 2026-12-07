import { NaverMapMarkerOverlay } from '@mj-studio/react-native-naver-map'
import type { MarkerCluster } from '@ev-flow/core/lib/mapMarkers'
import { memo } from 'react'
import { PILL_IMAGES } from './markerImages'
import { FILL_COLOR, TEXT_COLOR, type RenderedPill } from './markerPills'

/** 묶음 개수를 이 수까지만 그대로 쓰고, 넘으면 '999+'로 줄임 (알약이 너무 넓어지지 않게) */
const MAX_COUNT_TEXT = 999

/** 그려 둔 알약이 아직 없을 때 쓰는 빈 알약 글자 수 범위 (StationMarker와 같은 미리 만든 그림) */
const MIN_TEXT_LENGTH = 3
const MAX_TEXT_LENGTH = 7

/** 빈 알약 위 캡션 글자 크기 (StationMarker CAPTION_TEXT_SIZE와 같음) */
const CAPTION_TEXT_SIZE = 14

/** 묶음 마커는 점 · 숫자 마커와 같은 순서, 추천보다 아래 (core toZIndex: 나머지 0 · 추천 1) */
const CLUSTER_Z_INDEX = 0

/** 묶음 알약 글자. 개수가 많으면 줄임 */
export function toClusterText(count: number) {
  return count > MAX_COUNT_TEXT ? `${MAX_COUNT_TEXT}+` : String(count)
}

type ClusterMarkerProps = {
  cluster: MarkerCluster
  /** 실행 중에 그려 둔 개수 알약 (markerPills 'cluster' 색). 없으면 빈 알약 + SDK 캡션 */
  pill: RenderedPill | undefined
  onTap: (cluster: MarkerCluster) => void
}

/**
 * 점이 너무 많을 때(전국을 멀리서 볼 때) 격자 칸 하나의 충전소를 개수 알약 하나로 그림
 * 누르면 지도 홈이 그 자리로 확대해 묶음을 풀어 보여 줌
 */
export const ClusterMarker = memo(function ClusterMarker({
  cluster,
  pill,
  onTap,
}: ClusterMarkerProps) {
  const text = toClusterText(cluster.count)
  // 그려 둔 알약이 없으면 글자 수에 맞는 빈 알약(묶음 색 그림이 없어 '안 됨' 회색)에 캡션으로 개수를 얹음
  const length = Math.min(Math.max(text.length, MIN_TEXT_LENGTH), MAX_TEXT_LENGTH)
  const image = pill ?? PILL_IMAGES.unavailable[length]
  return (
    <NaverMapMarkerOverlay
      latitude={cluster.lat}
      longitude={cluster.lng}
      image={image.image}
      width={image.width}
      height={image.height}
      anchor={{ x: 0.5, y: 0.5 }}
      // 개수가 든 그림이면 캡션은 비움 (빈 글자면 SDK가 캡션을 그리지 않음)
      caption={{
        text: pill ? '' : text,
        align: 'Center',
        textSize: CAPTION_TEXT_SIZE,
        color: TEXT_COLOR.cluster,
        haloColor: pill ? FILL_COLOR.cluster : FILL_COLOR.unavailable,
      }}
      zIndex={CLUSTER_Z_INDEX}
      isHideCollidedMarkers={false}
      onTap={() => onTap(cluster)}
    />
  )
})
