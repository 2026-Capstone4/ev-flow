import * as Location from 'expo-location'
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router'
import { ChevronRight, LocateFixed, Search, X } from 'lucide-react-native'
import { type ReactNode, useCallback, useState } from 'react'
import {
  Alert,
  AppState,
  Linking,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native'
import { Text, TextInput } from '../../components/Text'
import { DividedText } from '../../components/DividedText'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMapView } from '@ev-flow/core/hooks/useMapView'
import { UNMATCHED_REGION_CODE } from '@ev-flow/core/hooks/useServiceAreaRegionData'
import {
  NEARBY_LIMIT,
  useServiceAreaRoutesData,
} from '@ev-flow/core/hooks/useServiceAreaRoutesData'
import { getRouteLabel } from '@ev-flow/core/lib/nationwideServiceArea'
import { APP_SERVICE_AREA_INFO_LABEL } from '@ev-flow/core/lib/serviceArea'
import { formatDistance } from '@ev-flow/core/lib/stationSearch'
import { COLORS } from '@ev-flow/core/lib/theme'
import type { NationwideServiceArea } from '@ev-flow/core/types/serviceArea'
import { RouteBadge } from '../../components/RouteBadge'
import { SegmentedControl } from '../../components/SegmentedControl'
import { ServiceAreaRow } from '../../components/ServiceAreaRow'
import { UpdateStatus } from '../../components/UpdateStatus'
import { APP_LOCATE_FAILURE_MESSAGE, useCurrentLocation } from '../../hooks/useCurrentLocation'
import { IS_GEOLOCATION_ENABLED } from '../../lib/config'
import { pushWithoutKeyboard } from '../../lib/navigation'

/** 상태 표시줄 아래 제목까지 띄우는 여백 */
const TOP_GAP = 16

type ListView = 'nearby' | 'route' | 'region'

const VIEW_OPTIONS: { value: ListView; label: string }[] = [
  { value: 'nearby', label: '가까운순' },
  { value: 'route', label: '노선별' },
  { value: 'region', label: '지역별' },
]

// 전국 고속도로 휴게소 (하단 탭 두 번째). 처음엔 노선별, 노선별 · 지역별은 누르면 노선 · 지역 화면으로 넘어감
// 가까운순은 맨 왼쪽에 두되 기본으로 고르지 않음 (12/3)
// 위 검색창에 입력하면 묶음 대신 검색 결과를 보여 주고, 결과를 누르면 바로 휴게소 상세로 감
// 줄을 누르면 키보드를 먼저 내리고 넘어감 (pushWithoutKeyboard)
export default function ServiceAreaListScreen() {
  // 노선 화면에서 돌아와도 고른 묶음이 유지되도록 화면 값(?view=)에 둠
  const params = useLocalSearchParams<{ view?: string }>()
  const view: ListView =
    params.view === 'region' ? 'region' : params.view === 'nearby' ? 'nearby' : 'route'
  const insets = useSafeAreaInsets()
  const { height: windowHeight } = useWindowDimensions()
  // 검색어는 한글 조합이 끊기지 않게 화면 안 상태로 받음. 상세에 갔다 와도 탭 화면이 살아 있어 유지됨
  const [searchText, setSearchText] = useState('')
  // 지도 홈과 같은 사용자 위치. 권한이 없으면 시연 위치(마포구)라 아래 안내로 알려 줌
  const { userLocation, isUserLocationMeasured } = useMapView()
  const { isPermitted, requestLocation, isLocating } = useNearbyLocationPermission()
  // 거리 기준을 그대로 믿어도 되는지. 시연 빌드는 늘 시연 위치라 그대로 두고,
  // 위치 기능 빌드는 권한이 있고 기기에서 위치를 실제로 쟀을 때만 (위치 서비스 꺼짐 · 아직 못 잼이면 마포구 기본값)
  const isDistanceFromDevice = !IS_GEOLOCATION_ENABLED || (isPermitted && isUserLocationMeasured)
  const {
    routes,
    regions,
    searchResults,
    nearbyAreas,
    unmatchedCount,
    totalCount,
    updatedAt,
    isError,
    loadState,
  } = useServiceAreaRoutesData(searchText, userLocation)
  const isSearching = searchText.trim() !== ''

  // 묶음을 바꾸면 화면 기록을 쌓지 않고 이 화면의 값만 바꿈
  const changeView = (value: ListView) => router.setParams({ view: value })

  return (
    <ScrollView
      // 키보드가 떠 있어도 결과를 한 번에 누를 수 있고, 목록을 끌면 키보드가 내려감
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      className="flex-1 bg-bg-subtle"
      contentContainerClassName="gap-3 px-4 pb-6"
      contentContainerStyle={{ paddingTop: insets.top + TOP_GAP }}
    >
      <View className="gap-0.5">
        <Text className="font-bold text-[22px] text-text-primary">고속도로 휴게소</Text>
        <DividedText
          items={[totalCount !== undefined ? `전국 ${totalCount}곳` : '전국', '현재 충전기 현황']}
          textClassName="font-medium text-[14px] text-text-secondary"
        />
      </View>
      <View className="flex-row items-center gap-2 rounded-md bg-bg-page px-3.5">
        <Search size={18} strokeWidth={2} color={COLORS['text-secondary']} />
        <TextInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder="휴게소 · 고속도로 · 지역"
          placeholderTextColor={COLORS['text-secondary']}
          accessibilityLabel="휴게소 검색"
          returnKeyType="search"
          autoCorrect={false}
          // 검색창이라 iOS 자동 완성(AutoFill) 말풍선이 뜨지 않게 함
          autoComplete="off"
          className="min-w-0 flex-1 py-3.5 font-medium text-[17px] text-text-primary"
        />
        {/* 검색어가 있을 때만 지우기 버튼 */}
        {searchText !== '' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="검색어 지우기"
            onPress={() => setSearchText('')}
            hitSlop={8}
          >
            <X size={16} strokeWidth={2} color={COLORS['text-secondary']} />
          </Pressable>
        )}
      </View>
      {/* 검색 중에는 묶음 탭이 결과와 상관없어서 숨김 */}
      {!isSearching && (
        <SegmentedControl options={VIEW_OPTIONS} value={view} onChange={changeView} />
      )}
      {/* 갱신 알약 높이(28)를 미리 잡아 둬서, 목록이 들어와 알약이 생겨도 아래 패널이 밀려 내려가지 않음 */}
      <View className="min-h-[28px] flex-row items-center justify-between gap-2">
        <UpdateStatus updatedAt={updatedAt} isError={isError} />
        <Text className="flex-shrink-0 font-medium text-xs text-text-secondary">
          {APP_SERVICE_AREA_INFO_LABEL}
        </Text>
      </View>

      {/* 검색 중이면 검색 결과, 아니면 고른 묶음(노선별 · 지역별) */}
      {isSearching && searchResults ? (
        <SearchResults
          results={searchResults}
          onPress={(id) =>
            pushWithoutKeyboard({ pathname: '/service-areas/detail', params: { id } })
          }
        />
      ) : loadState === 'ready' && view === 'nearby' ? (
        <View className="gap-2">
          {/* 어디 기준 거리인지 늘 알림. 권한이 없거나 아직 위치를 못 재 마포구 기준이면 띠로 알리고, 누를 때만 권한을 물음 */}
          {/* 기기 위치 기준이면(시연 빌드는 시연 위치) 참고 정보라 상자 없이 목록 머리글로만 둠 (위 갱신 시각 줄과 같은 결) */}
          {isDistanceFromDevice ? (
            <View className="flex-row items-center gap-1.5 px-1">
              <LocateFixed size={14} strokeWidth={2} color={COLORS['text-secondary']} />
              <Text className="min-w-0 flex-1 font-medium text-[14px] text-text-secondary">
                {IS_GEOLOCATION_ENABLED ? '현재 위치' : '마포구'}에서 가까운 {NEARBY_LIMIT}곳
              </Text>
            </View>
          ) : (
            // 권한이 없으면 행동이 필요한 안내라 연한 파랑 띠로 눈에 띄게 함. 띠 전체를 눌러도 권한을 물음
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="지금은 마포구 기준 거리예요. 현재 위치로 보기"
              onPress={requestLocation}
              disabled={isLocating}
              className="flex-row items-center gap-2 rounded-md bg-brand-primary-bg py-2.5 pr-2.5 pl-3.5 active:opacity-80"
            >
              <LocateFixed size={18} strokeWidth={2} color={COLORS['brand-primary']} />
              <Text
                numberOfLines={1}
                className="min-w-0 flex-1 font-medium text-[14px] text-text-primary"
              >
                마포구 기준 거리예요
              </Text>
              {/* 누를 곳을 분명히 하려고 오른쪽에 작은 버튼 모양을 둠 */}
              <View className="flex-shrink-0 rounded-sm bg-brand-primary px-3 py-1.5">
                <Text className="font-bold text-[14px] text-text-on-brand">현재 위치로</Text>
              </View>
            </Pressable>
          )}
          <View className="overflow-hidden rounded-lg bg-bg-page">
            {nearbyAreas?.map(({ area, distanceMeters }, index) => (
              <ServiceAreaRow
                key={area.id}
                serviceArea={area}
                title={area.name}
                // 직선거리와 노선. 노선을 못 붙인 휴게소는 거리만. 실제 가는 길은 상세의 길찾기로
                details={[
                  formatDistance(distanceMeters),
                  area.routeName && getRouteLabel(area.routeName),
                ]}
                isFirst={index === 0}
                onPress={() =>
                  pushWithoutKeyboard({
                    pathname: '/service-areas/detail',
                    params: { id: area.id },
                  })
                }
              />
            ))}
          </View>
        </View>
      ) : loadState === 'ready' && view === 'region' ? (
        <View className="overflow-hidden rounded-lg bg-bg-page">
          {regions?.map((region, index) => (
            <GroupRow
              key={region.code}
              title={region.label}
              count={region.areaCount}
              isFirst={index === 0}
              onPress={() =>
                pushWithoutKeyboard({
                  pathname: '/service-areas/region',
                  params: { code: region.code },
                })
              }
            />
          ))}
        </View>
      ) : loadState === 'ready' ? (
        <View className="overflow-hidden rounded-lg bg-bg-page">
          {routes?.map((route, index) => (
            <GroupRow
              key={route.routeName}
              // 세 자리 번호 배지만큼 자리를 잡아 두어 노선 이름이 줄마다 같은 위치에서 시작하게 함
              badge={
                <View className="w-[36px] items-center">
                  <RouteBadge routeNo={route.routeNo} />
                </View>
              }
              title={route.label}
              // 양 끝 도시는 방향 버튼이 있는 노선만 (순환선 등은 없음)
              subtitle={route.ends && `${route.ends[0]}–${route.ends[1]}`}
              count={route.areaCount}
              isFirst={index === 0}
              onPress={() =>
                pushWithoutKeyboard({
                  pathname: '/service-areas/route',
                  params: { name: route.routeName },
                })
              }
            />
          ))}
          {/* 노선을 못 붙인 휴게소(민자 노선 등)는 맨 아래 한 줄로 모아 시도별 화면으로 */}
          {!!unmatchedCount && (
            <GroupRow
              title="노선 미확인"
              subtitle="민자 고속도로 등"
              count={unmatchedCount}
              isFirst={false}
              onPress={() =>
                pushWithoutKeyboard({
                  pathname: '/service-areas/region',
                  params: { code: UNMATCHED_REGION_CODE },
                })
              }
            />
          )}
        </View>
      ) : loadState === 'loading' ? (
        // 받아 올 목록(노선 30여 줄 · 지역 17줄)은 늘 화면보다 길어서, 빈 패널도 화면 높이만큼 잡아 화면 아래까지 채움
        <View style={{ height: windowHeight }} className="rounded-lg bg-bg-page" />
      ) : (
        <Text className="py-12 text-center font-medium text-sm text-text-secondary">
          {loadState === 'error' ? '휴게소 정보를 불러오지 못했습니다' : '휴게소가 없습니다'}
        </Text>
      )}
    </ScrollView>
  )
}

/**
 * 가까운순 탭이 기기 위치를 쓰는지 확인하고, 안내를 누르면 위치를 재서 사용자 위치를 바꿈
 * 시연 빌드(위치 기능 꺼짐)는 늘 시연 위치를 써서 안내를 띄우지 않음
 */
function useNearbyLocationPermission() {
  const [isPermitted, setIsPermitted] = useState(!IS_GEOLOCATION_ENABLED)
  const { locate, isLocating } = useCurrentLocation()

  // 탭에 들어올 때마다, 그리고 탭을 보는 중 앱이 다시 앞으로 올 때마다 권한을 다시 봄
  // 설정 앱에서 허용하고 돌아오면 화면 포커스는 그대로라 AppState로 따로 알아챔
  useFocusEffect(
    useCallback(() => {
      // 위치 기능이 꺼진 빌드는 볼 것이 없음
      if (!IS_GEOLOCATION_ENABLED) return
      let isActive = true
      const check = () =>
        Location.getForegroundPermissionsAsync()
          .then(({ granted }) => {
            // 확인하는 사이 탭을 떠났으면 바꾸지 않음
            if (isActive) setIsPermitted(granted)
          })
          .catch(() => {
            // 확인 자체가 실패하면 권한이 없는 것으로 보고 안내를 띄움
            if (isActive) setIsPermitted(false)
          })
      check()
      const subscription = AppState.addEventListener('change', (status) => {
        // 앱이 다시 앞으로 왔을 때만 봄
        if (status === 'active') check()
      })
      return () => {
        isActive = false
        subscription.remove()
      }
    }, []),
  )

  const requestLocation = async () => {
    const result = await locate()
    // 찾았으면 안내를 닫음. 사용자 위치는 locate가 바꿔서 목록이 다시 정렬됨
    if (result.ok) {
      setIsPermitted(true)
      return
    }
    // 예전에 거부해 OS가 더 묻지 않으면 설정 앱으로 갈지 물음
    if (result.isBlocked) {
      Alert.alert(
        '위치 권한이 꺼져 있어요',
        '가까운 휴게소를 보려면 설정 앱에서\nEV Flow의 위치 접근을 허용해 주세요.',
        [
          { text: '취소', style: 'cancel' },
          { text: '설정 열기', onPress: () => Linking.openSettings() },
        ],
      )
      return
    }
    // 방금 거부 · 위치 서비스 꺼짐 · 시간 초과 등은 이유만 알림
    Alert.alert('현재 위치를 찾지 못했어요', APP_LOCATE_FAILURE_MESSAGE[result.reason])
  }

  return { isPermitted, requestLocation, isLocating }
}

type GroupRowProps = {
  /** 왼쪽 배지 (노선 번호). 지역 줄은 없음 */
  badge?: ReactNode
  title: string
  /** 이름 옆 작은 글자 (노선 양 끝 도시 등) */
  subtitle?: string | null
  /** 오른쪽 휴게소 수 */
  count: number
  isFirst: boolean
  onPress: () => void
}

/** 노선별 · 지역별 목록 한 줄. 배지 · 이름 · 작은 설명 · 휴게소 수 · 화살표 */
function GroupRow({ badge, title, subtitle, count, isFirst, onPress }: GroupRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} 휴게소 ${count}곳`}
      onPress={onPress}
      className={`min-h-[56px] flex-row items-center gap-3 px-4 py-3 active:bg-bg-subtle ${
        isFirst ? '' : 'border-t border-border-default'
      }`}
    >
      {badge}
      {/* 이름 크기는 휴게소 줄(ServiceAreaRow) 이름과 같은 16 */}
      <Text numberOfLines={1} className="min-w-0 flex-1 text-[16px]">
        <Text className="font-bold text-[16px] text-text-primary">{title}</Text>
        {/* 작은 설명이 있을 때만 이름 옆에 */}
        {subtitle && (
          <Text className="font-medium text-[14px] text-text-secondary">
            {'  '}
            {subtitle}
          </Text>
        )}
      </Text>
      {/* 휴게소 수도 이름 · 휴게소 줄 숫자와 같은 16 */}
      <Text className="font-medium text-[16px] text-text-secondary">{count}곳</Text>
      <ChevronRight size={18} strokeWidth={2} color={COLORS['text-secondary']} />
    </Pressable>
  )
}

type SearchResultsProps = {
  results: NationwideServiceArea[]
  onPress: (id: string) => void
}

/** 검색 결과 목록. 이름은 방향이 들어간 이름, 옆에 노선(없으면 노선 미확인)을 작게 */
function SearchResults({ results, onPress }: SearchResultsProps) {
  // 찾은 휴게소가 없으면 안내 문구만
  if (results.length === 0) {
    return (
      <Text className="py-12 text-center font-medium text-sm text-text-secondary">
        찾는 휴게소가 없어요
      </Text>
    )
  }
  return (
    <View className="gap-2">
      <Text className="px-1 font-medium text-[14px] text-text-secondary">
        검색 결과 {results.length}곳
      </Text>
      <View className="overflow-hidden rounded-lg bg-bg-page">
        {results.map((area, index) => (
          <ServiceAreaRow
            key={area.id}
            serviceArea={area}
            title={area.name}
            details={[area.routeName ? getRouteLabel(area.routeName) : '노선 미확인']}
            isFirst={index === 0}
            onPress={() => onPress(area.id)}
          />
        ))}
      </View>
    </View>
  )
}
