# 운영자 API

운영자 로그인과 대시보드 API 8개의 요청 · 응답. 공통 규약은 [README.md](README.md). `POST /auth/login`을 뺀 전부가 로그인 쿠키를 요구한다 — 없거나 만료되면 401 `UNAUTHORIZED`.

## 목차

- [분석서 해석](#분석서-해석)
- [인증 — 7 · 8 · 9번](#인증--7--8--9번)
- [대시보드 공통](#대시보드-공통)
- [10. 이용률 — `GET /admin/utilization`](#10-이용률--get-adminutilization)
- [11. 충전기 목록 — `GET /admin/chargers`](#11-충전기-목록--get-adminchargers)
- [12. 수집 상태 — `GET /admin/collection-status`](#12-수집-상태--get-admincollection-status)
- [13. 결측 현황 — `GET /admin/missing-stats`](#13-결측-현황--get-adminmissing-stats)
- [14. 결측 대체 예측 건수 — `GET /admin/imputed-count`](#14-결측-대체-예측-건수--get-adminimputed-count) (만들지 않음)

---

## 분석서 해석

요구사항만으로 정해지지 않아 해석한 것. 🟡 반대 의견 없으면 확정.

| 항목 | 분석서 | 이 명세의 해석 |
|---|---|---|
| 기간 `period`와 차트 구간 | ADM-001은 "시간대별(오늘) · 요일별(최근 4주)" 고정, ADM-005는 "기간(일 · 주) 선택" | `day` = 오늘 시간대별(0~23시), `week` = 최근 4주 요일별 평균. 결측(13번)은 `day` = 오늘 시간대별, `week` = 최근 7일 날짜별 |
| 이용률 | 정의 없음 | 기간 동안의 **시점 점유율 평균** (용어 정의 p.9) = 충전 중 관측 수 ÷ (사용 가능 + 충전 중 관측 수). `stopped` · `maintenance` · `unknown`은 분모에서 뺌. 버스전용 제외. 기간 평균(`averageOccupancyRate`)도 칸별 비율의 평균이 아니라 관측을 합친 비율 |
| 관측 | 정의 없음 | 수집 성공 회차(`success` · `partial`)에 저장된 상태 로그 1행 (서울, 휴게소는 바뀐 순간만 저장한 기록에서 같은 값을 셈). `failed` 소급 회차의 로그는 직전 상태를 복사한 것이라 뺌. 시간 구간은 회차 시작 시각(KST) 기준 |
| 마지막 수신 시각 (ADM-002) | 정의 없음 | collector가 매 사이클 마지막 상태를 다시 쓰므로 충전기별 수신 시각이 따로 없음 → API의 상태 갱신 시각(`statUpdDt`)을 그대로 보냄. 운영사마다 갱신 방식이 달라 참고용 |

---

## 인증 — 7 · 8 · 9번

### 7. 로그인 — `POST /auth/login`

```json
{ "loginId": "admin", "password": "••••••••" }
```

**응답 200**: 본문과 함께 `Set-Cookie`(HttpOnly)로 토큰을 내려준다.

```json
{ "admin": { "loginId": "admin", "name": "장승민" }, "expiresAt": "2026-10-30T16:05:00+09:00" }
```

| 필드 | 설명 |
|---|---|
| `expiresAt` | 로그인 만료 시각 — 프론트는 만료 안내에 씀. 로그인 후 2시간 (연장 없음) |

**에러**: 401 `INVALID_CREDENTIALS` · 429 `LOGIN_LOCKED`(`Retry-After`) · 422 `VALIDATION_ERROR`

쿠키: `HttpOnly` · `SameSite=Strict` · `Path=/api`, `Domain`은 지정하지 않는다 — Vite 개발 프록시를 거쳐도 저장되게 함. `Secure`도 붙인다 — 로컬 http 개발에서 쿠키가 저장되지 않으면 `.env`에 `AUTH_COOKIE_SECURE=false`. 쿠키 이름 `evflow_admin_token`.

### 8. 로그아웃 — `POST /auth/logout`

**응답 204**: 본문 없음. 쿠키를 지운다.

### 9. 로그인 상태 — `GET /auth/me`

**응답 200**: 7번 응답과 같은 모양. 대시보드 진입 시 로그인 여부 · 만료 시각 확인용 (AUTH-002).

---

## 대시보드 공통

| 파라미터 | 값 | 기본값 |
|---|---|---|
| `region` | `all` · `seoul`(서울 전체) · `city`(도심, 현재 마포구) · `service_area`(휴게소) | `all` |
| `period` | `day` · `week` | `day` |
| `district` | 서울 구 코드(충전기 API zscode, 예: `11680` 강남구 · `11440` 마포구) — `region=seoul`(마포구는 `city`도)일 때만. 휴게소 시도 코드(충전기 API zcode, 예: `41` 경기도) — `region=service_area`일 때만. 10 · 11번만 | 없음 |

- `seoul`은 `city`(마포구)와 수집 대상 `live`(마포구를 뺀 서울)를 합친 것 — 겹치는 충전기 없음. `all`은 `city` · `live` · `service_area` 셋 모두 (2026-11-25)
- `district`는 충전소 주소의 구(`gugun`)로 거른다. 코드표는 `backend/app/schemas/admin.py` `SEOUL_DISTRICTS` (25개 구). 서울이 아닌 지역에 주거나 표에 없는 코드면 422. 12 · 13번은 받지 않는다 — 서울은 API 한 번으로 받아 수집 상태 · 결측이 구로 나뉘지 않음 (2026-11-25)
- 휴게소 `district`는 충전소의 시도 코드(`service_area_stations.zcode`)로 거른다. 코드표는 사용자 API 15번과 같은 `backend/app/schemas/service_area.py` `SIDO_NAMES` (16개 시도, 휴게소가 있는 곳은 세종 · 제주를 뺀 14곳). 휴게소가 아닌 지역에 주거나 표에 없는 코드면 422. 12 · 13번은 역시 받지 않는다 — 전국 휴게소를 한 번에 받음 (2026-11-28)
- 날짜 경계는 KST 0시. "오늘"은 KST 오늘 0시부터 지금까지. 시연 스냅샷에서는 "지금" = 스냅샷 시각 ([README 시연 기준 시각](README.md#기본))
- 응답의 `from` · `to`는 실제 집계 기간 — `week`가 이용률(최근 4주)과 결측(최근 7일)에서 기간이 달라 화면에 함께 표시
- 버스전용 충전기는 모든 집계에서 뺀다 — 결측(13번)은 `collection_runs`의 서비스 대상 기준 수(`eligible_expected_count` · `eligible_matched_count`)를 쓴다
- 사용자 API와 달리 `dataQuality`는 없다 — 수집 상태는 12번에서 직접 보여 준다

---

## 10. 이용률 — `GET /admin/utilization`

시간대별 · 요일별 이용률 차트 (ADM-001).

**응답 200** (`period=day`)

```json
{
  "region": "all",
  "period": "day",
  "from": "2026-10-30T00:00:00+09:00",
  "to": "2026-10-30T14:05:00+09:00",
  "averageOccupancyRate": 0.072,
  "series": [
    { "bucket": 0, "label": "0시", "occupancyRate": 0.031, "observationCount": 2280 },
    { "bucket": 14, "label": "14시", "occupancyRate": null, "observationCount": 0 }
  ]
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `series` | object[] | `day`: 0~23시 24개 · `week`: 월~일 7개 (`bucket` 0 = 월요일) |
| `occupancyRate` | number \| null | 0~1. 관측이 없으면 `null` (아직 오지 않은 시간 포함) |
| `observationCount` | number | 분모에 들어간 관측 수 — 표본이 적은 칸 구분용 |

끝난 날 · 끝난 시간대는 Redis에 저장해 두고 쓴다. collector가 매시 12분(과 시작 2분 뒤)에 미리 채워 화면 요청은 진행 중인 시간대만 DB에서 센다. 서울 구별 · 휴게소 시도별 날짜 집계도 같이 채운다

`district`를 주면 응답 `district`에 그 코드가 오고, 아니면 `null`.

---

## 11. 충전기 목록 — `GET /admin/chargers`

전체 충전기의 현재 상태 · 오늘 이용률 · 마지막 수신 시각 (ADM-002). 정렬은 프론트에서 한다 (기본: 상태별).

- 휴게소 현대엔지니어링(HY) E-pit 이중 등록 19곳은 뺀다 (2026-11-25) — 사용자 휴게소 API(15 · 16번, `user.md`)와 같은 기준. 상태가 늘 확인 불가(stat 9)라 넣으면 상태 미확인으로 잘못 세어짐

**응답 200**

```json
{
  "updatedAt": "2026-10-30T14:05:00+09:00",
  "chargers": [
    {
      "region": "city",
      "stationId": "ME19A601",
      "stationName": "망원동 공영주차장1",
      "chargerId": "21",
      "status": "unknown",
      "stat": "9",
      "unstable": true,
      "todayOccupancyRate": 0.42,
      "statUpdatedAt": "2026-10-28T09:12:00+09:00"
    }
  ]
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `region` | string | 수집 대상 `city` · `live` · `service_area` — `region=seoul`이면 `city` · `live`가 섞여 온다 |
| `stationName` | string | 도심 · 서울은 충전소명, 휴게소는 휴게소명. 밑줄은 사용자 API 1번 `name`과 같은 규칙으로 정리 |
| `district` · `districtName` | string \| null | 도심은 구 코드 · 이름(`11680` · `강남구`), 휴게소는 시도 코드 · 이름(`41` · `경기도`). 구 · 시도를 모르는 충전소는 `null`. `district`로 요청하면 그 구 · 시도 충전기만 온다 — 요약 카드(충전기 수 · 현재 이용률 · 운영 중지 · 점검)는 이 목록으로 계산 |
| `status` | string | 화면 상태 (README) |
| `updatedAt` | string | 대상별 마지막 성공 수집 시각 중 오래된 쪽 (`region=all`) |
| `stat` | string \| null | API 원본 상태 코드 — 통신이상(1) · 상태미확인(9) 등 이상 충전기 구분용. 마지막 성공 회차에 그 충전기 행이 없으면 `null` |
| `unstable` | boolean | 원천 데이터 문제로 2↔9를 반복하는 충전기인지 — 사용자 API `Charger.unstable`과 같은 기준. `stat`이 9여도 이 값이 `true`면 고장이 아니라 원래 오가는 충전기 |
| `todayOccupancyRate` | number \| null | 오늘 이용률. 관측이 없으면 `null` |
| `statUpdatedAt` | string \| null | API의 상태 갱신 시각 — [분석서 해석](#분석서-해석) 참고 |

---

## 12. 수집 상태 — `GET /admin/collection-status`

마지막 수집 시각 · 실패 횟수 · API 응답 지연 (ADM-003).

**응답 200**

```json
{
  "targets": [
    {
      "target": "city",
      "zscode": "11440",
      "lastRunAt": "2026-10-30T14:05:00+09:00",
      "lastStatus": "success",
      "lastSuccessAt": "2026-10-30T14:05:00+09:00",
      "failedRunsToday": 2,
      "lastApiLatencyMs": 840,
      "averageApiLatencyMsToday": 910
    }
  ]
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `target` | string | `city` · `live` · `service_area`. `region=seoul`이면 `city` · `live`, `all`이면 셋 다 |
| `lastStatus` | string | `running` · `success` · `partial` · `failed` (CollectionRun.status) |
| `lastSuccessAt` | string \| null | 마지막 `success` 실행 시각 (`partial` 제외) |
| `failedRunsToday` | number | 오늘 `failed` · `partial` 실행 수 |
| `averageApiLatencyMsToday` | number \| null | 오늘 실행들의 `getChargerStatus` 응답 지연 평균 (반올림) |

---

## 13. 결측 현황 — `GET /admin/missing-stats`

기간별 수집 결측 (ADM-004).

**응답 200** (`period=week`)

```json
{
  "region": "city",
  "period": "week",
  "from": "2026-10-24T00:00:00+09:00",
  "to": "2026-10-30T14:05:00+09:00",
  "series": [
    { "bucket": "2026-10-24", "label": "10/24", "expectedCount": 54720, "matchedCount": 54100, "missingCount": 620, "missingRate": 0.011, "failedRuns": 1 }
  ]
}
```

| 필드 | 타입 | 설명 |
|---|---|---|
| `series` | object[] | `day`: 오늘 0~23시 · `week`: 최근 7일 날짜별 |
| `expectedCount` · `matchedCount` | number | 해당 구간 수집 실행들의 서비스 대상(버스전용 제외) 대상 · 저장 수 합 (`eligible_expected_count` · `eligible_matched_count`). 진행 중(`running`) 실행과 이 값을 채우기 전 실행은 뺌 |
| `missingRate` | number \| null | `missingCount ÷ expectedCount`. 실행이 없으면 `null` |
| `failedRuns` | number | `failed` 실행 수 — `partial`은 대부분 Info 보정 실패라 결측이 아님 |

---

## 14. 결측 대체 예측 건수 — `GET /admin/imputed-count`

> **만들지 않음 (2026-11-25)** — 결측 대체를 사실상 하기 어려워 대시보드에 나타내지 않기로 함. 운영 현황 카드는 13번 결측 현황의 오늘 결측 건수 · 결측률을 보여 주고, 데이터 수집 화면의 결측 대체 칸은 지움. 아래는 처음 설계 기록.

결측 대체가 적용된 예측 건수 (ADM-006). 예측은 도심만이라 `region`이 없다. ⏳ `prediction_log` 테이블 추가 후. 결측 구간은 ml이 대체값을 채워 예측한다 (UC-S02 2a).

**응답 200**

```json
{ "period": "day", "from": "2026-10-30T00:00:00+09:00", "to": "2026-10-30T14:05:00+09:00", "imputedCount": 12, "totalCount": 2856 }
```

| 필드 | 설명 |
|---|---|
| `imputedCount` | `prediction_log.is_imputed = true` 건수 |
| `totalCount` | 같은 기간 전체 예측 건수 |
