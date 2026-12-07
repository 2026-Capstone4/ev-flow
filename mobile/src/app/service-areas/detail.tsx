import { useLocalSearchParams } from 'expo-router'
import { Info } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { Text } from '../../components/Text'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNow } from '@ev-flow/core/hooks/useNow'
import { useNationwideServiceAreaDetailData } from '@ev-flow/core/hooks/useNationwideServiceAreaDetailData'
import { AVAILABILITY_TONE_CLASS, getAvailabilityTone } from '@ev-flow/core/lib/serviceArea'
import { COLORS } from '@ev-flow/core/lib/theme'
import { BackButton } from '../../components/BackButton'
import { Button } from '../../components/Button'
import { ChargerRow } from '../../components/ChargerRow'
import { DividedText } from '../../components/DividedText'
import { UpdateStatus } from '../../components/UpdateStatus'
import { type MapApp, openMapCarRoute } from '../../lib/openMapApp'
import { KoreanText } from '../../components/KoreanText'
import { getFooterPaddingBottom } from '../../lib/footerPadding'

/** 아래 버튼 영역의 최소 여백 (웹 max(12px, safe-area)). 플랫폼별 계산은 lib/footerPadding.ts getFooterPaddingBottom */
const FOOTER_MIN_PADDING = 12

// 전국 휴게소 상세 (/service-areas/detail?id=). id는 15번 목록의 id(노선이 붙은 곳은 휴게소명, 못 붙인 곳은 statId)
// 휴게소는 앱 안 경로 미리보기가 없어서(POST /routes는 도심 충전소만) 길찾기 버튼이 바로 네이버 지도 · 카카오맵 앱을 엶
export default function ServiceAreaDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>()
  const id = params.id ?? ''
  const now = useNow()
  const insets = useSafeAreaInsets()
  const { serviceArea, chargerGroups, unknownCount, updatedAt, isError, isNotFound } =
    useNationwideServiceAreaDetailData(id)

  // 고른 지도 앱으로 휴게소까지 자동차 길찾기를 엶. 버튼은 serviceArea가 있을 때만 보여 없으면 아무것도 안 함
  const openRoute = (app: MapApp) => {
    if (!serviceArea) return
    void openMapCarRoute(
      app,
      {
        lat: serviceArea.lat,
        lng: serviceArea.lng,
        name: serviceArea.name,
      },
      // ID는 화면 보기와 같은 ?id= 값
      { target: 'service_area', service_area_id: id, service_area_name: serviceArea.name },
    )
  }

  return (
    <View className="flex-1 bg-bg-page" style={{ paddingTop: insets.top }}>
      <View className="h-[52px] flex-row items-center gap-2 px-4">
        <BackButton />
        <Text className="font-bold text-[18px] text-text-primary">휴게소 상세</Text>
      </View>

      {serviceArea && chargerGroups ? (
        <>
          <ScrollView className="flex-1" contentContainerClassName="gap-6 px-4 pt-2 pb-8">
            <View className="items-start gap-1.5">
              <Text className="font-bold text-[22px] text-text-primary">{serviceArea.name}</Text>
              <DividedText
                items={[
                  serviceArea.routeName ?? '노선 미확인',
                  `급속 ${serviceArea.totalChargers}기`,
                ]}
                textClassName="font-medium text-sm text-text-secondary"
              />
              <UpdateStatus updatedAt={updatedAt} isError={isError} />
            </View>

            <View className="flex-row gap-2 rounded-sm bg-bg-subtle px-3 py-2.5">
              <View className="pt-px">
                <Info size={16} strokeWidth={2} color={COLORS['text-secondary']} />
              </View>
              <KoreanText className="flex-1 font-medium text-[14px] text-text-secondary">
                휴게소는 현재 충전기 현황만 보여줘요. 혼잡 예측과 예상 대기는 도심 충전소에서만
                제공해요.
              </KoreanText>
            </View>

            <View className="gap-1.5">
              <Text className="font-bold text-base text-text-primary">지금 사용 가능</Text>
              {/* 큰 숫자와 작은 글자의 바닥선을 맞추려고 한 Text 안에 넣음 */}
              {/* Android는 안쪽 작은 글자의 줄 높이로 줄 전체를 그려 큰 숫자가 잘려서, 큰 숫자에 맞춘 줄 높이를 바깥에 둠 */}
              <Text className="leading-[40px]">
                <Text
                  className={`font-bold text-[32px] ${
                    AVAILABILITY_TONE_CLASS[
                      getAvailabilityTone(
                        serviceArea.availableChargers,
                        serviceArea.totalChargers,
                        unknownCount,
                      )
                    ]
                  }`}
                >
                  {serviceArea.availableChargers}대
                </Text>
                <Text className="font-medium text-base text-text-secondary">
                  {' '}
                  / 급속 {serviceArea.totalChargers}기
                </Text>
              </Text>
            </View>

            <View className="gap-3">
              <Text className="font-bold text-base text-text-primary">충전기 현황</Text>
              {chargerGroups.map(({ operator, stations }) => (
                <View key={operator} className="gap-2">
                  {/* 운영기관이 하나면 묶음 제목은 생략 */}
                  {chargerGroups.length > 1 && (
                    <Text className="font-medium text-[14px] text-text-secondary">{operator}</Text>
                  )}
                  {/* 충전기 번호가 충전소마다 01부터라 충전소별로 상자를 나눠 번호 중복을 구분 */}
                  {stations.map(({ stationId, chargers }) => (
                    <View
                      key={stationId}
                      className="overflow-hidden rounded-md border border-border-default"
                    >
                      {chargers.map((charger, index) => (
                        <ChargerRow
                          key={charger.chargerId}
                          charger={charger}
                          now={now}
                          isLast={index === chargers.length - 1}
                        />
                      ))}
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>

          <View
            className="border-t border-border-default px-4 pt-3"
            style={{ paddingBottom: getFooterPaddingBottom(insets.bottom, FOOTER_MIN_PADDING) }}
          >
            {/* 도심 충전소 길찾기 화면처럼 네이버 · 카카오 두 버튼을 반씩 나눠 놓음. 문구도 같게 맞춰 360dp 폭에서 한 줄에 들어가게 함 */}
            <View className="flex-row gap-2">
              <Button className="flex-1" onPress={() => openRoute('naver')}>
                네이버 지도로 안내
              </Button>
              <Button className="flex-1" onPress={() => openRoute('kakao')}>
                카카오맵으로 안내
              </Button>
            </View>
          </View>
        </>
      ) : isNotFound || isError ? (
        <View className="flex-1 items-center justify-center">
          <Text className="font-medium text-sm text-text-secondary">
            {isNotFound ? '휴게소를 찾을 수 없습니다' : '휴게소 정보를 불러오지 못했습니다'}
          </Text>
        </View>
      ) : (
        // 처음 불러오는 동안 자리만 잡아 둠 (웹의 깜빡이는 회색 상자. 앱은 움직임 없이)
        <View className="gap-3 px-4 pt-2">
          <View className="h-7 w-2/3 rounded-sm bg-bg-subtle" />
          <View className="h-5 w-1/2 rounded-sm bg-bg-subtle" />
          <View className="mt-4 h-24 rounded-md bg-bg-subtle" />
        </View>
      )}
    </View>
  )
}
