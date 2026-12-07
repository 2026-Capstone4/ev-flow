import { useEffect, useMemo, useRef, useState } from 'react'

/**
 * 한 프레임에 새로 올리는 마커 수. 120Hz 화면의 한 프레임(약 8ms) 안에 네이티브 마커를 만들 수 있을 만큼만
 * 1,500개면 약 10프레임(120Hz 기준 0.08초)에 걸쳐 다 올라감
 */
const MOUNT_PER_FRAME = 150

/**
 * 새로 생기는 항목을 프레임마다 MOUNT_PER_FRAME개씩 나눠 올리는 훅
 * 줌을 바꿔 묶음 → 점 · 숫자로 바뀔 때 SDK 마커 수백~천여 개를 한 프레임에 만들면 화면이 멈칫해서(실기기 120 → 60fps) 나눔
 * - 이미 올라가 있는 항목은 그대로 두고 props만 바뀜 (점 ↔ 숫자 등)
 * - 목록에서 빠진 항목은 바로 내림 (지난 마커가 남아 보이지 않게)
 * - 새 항목은 items 순서대로 올라가서, 앞에 둔 추천 · 숫자 마커가 먼저 보임
 */
export function useProgressiveMount<T>(items: T[], keyOf: (item: T) => string) {
  const [mountedKeys, setMountedKeys] = useState<ReadonlySet<string>>(() => new Set())
  // 다음 프레임 계산에 쓰는 지금 올라간 키. state 갱신 함수 안에서 프레임을 예약하지 않으려고 따로 둠
  const mountedRef = useRef<ReadonlySet<string>>(mountedKeys)

  // 이번 목록의 키 순서. keyOf는 바깥에서 고정 함수로 넘김
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const keys = useMemo(() => items.map(keyOf), [items])

  useEffect(() => {
    const keySet = new Set(keys)
    let frame = 0
    /** 한 프레임 분량을 올리고, 남은 게 있으면 다음 프레임에 이어서 올림 */
    const step = () => {
      // 목록에서 빠진 키는 버리고 남은 것만 이어받음
      const next = new Set<string>()
      mountedRef.current.forEach((key) => {
        if (keySet.has(key)) next.add(key)
      })
      let added = 0
      for (const key of keys) {
        // 한 프레임 분량을 채웠으면 다음 프레임으로 미룸
        if (added >= MOUNT_PER_FRAME) break
        if (next.has(key)) continue
        next.add(key)
        added += 1
      }
      // 빠진 것도 새로 올린 것도 없으면(폴링으로 같은 목록이 다시 옴) 다시 그리지 않음
      if (added === 0 && next.size === mountedRef.current.size) return
      mountedRef.current = next
      setMountedKeys(next)
      // 아직 못 올린 키가 있으면 다음 프레임에 이어서 올림
      if (next.size < keys.length) frame = requestAnimationFrame(step)
    }
    step()
    return () => cancelAnimationFrame(frame)
  }, [keys])

  // 올라간 키만 남김. 빠진 키는 위 effect보다 먼저 여기서 걸러져 바로 내려감
  return useMemo(
    () => items.filter((_, index) => mountedKeys.has(keys[index])),
    [items, keys, mountedKeys],
  )
}
