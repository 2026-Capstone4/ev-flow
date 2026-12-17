#!/usr/bin/env bash
# pg_dump 일 1회 백업 - cron에서 호출함
# 수집 데이터는 재수집이 불가능하므로 매일 받아둠
set -euo pipefail

BACKUP_DIR=/home/ubuntu/backups
COMPOSE_DIR=/home/ubuntu/ev-flow/backend
# 백업이 끝난 뒤 남는 덤프 개수 (2 이상) - 날짜가 아니라 개수로 셈
# 날짜 기준이면 백업이 며칠 실패했을 때 멀쩡한 옛 덤프만 지워짐
KEEP_COUNT=3
# 덤프를 쓰고도 남아야 하는 공간(MB) - Postgres가 WAL을 못 쓰면 수집이 멈춤 (2026-12-11 장애)
RESERVE_MB=1024

mkdir -p "$BACKUP_DIR"
cd "$COMPOSE_DIR"

# POSTGRES_* 만 읽어옴 - API 키까지 셸 환경에 올리지 않기 위함
set -a
. <(grep -E '^POSTGRES_' ./.env)
set +a

# 완성된 덤프 목록, 새것부터 - 파일 이름이 날짜라 이름순이 시간순
list_dumps() {
  find "$BACKUP_DIR" -maxdepth 1 -name 'evflow_*.dump' | sort -r
}

# 실패를 Discord로 알림 - collector 알림과 같은 Webhook, 주소가 없으면 건너뜀
notify() {
  local url
  url=$(grep -E '^DISCORD_WEBHOOK_URL=' ./.env | cut -d= -f2- | tr -d "\"'" || true)
  # 알림 실패가 백업 결과를 바꾸면 안 됨
  if [ -n "$url" ]; then
    curl -fsS -m 5 -H 'Content-Type: application/json' \
      -d "{\"content\": \"🚨 [EV-flow] DB 백업 실패 - $1\"}" "$url" > /dev/null || true
  fi
}

fail() {
  echo "$(date '+%F %T') 백업 실패 - $1" >&2
  notify "$1"
  exit 1
}

OUT="$BACKUP_DIR/evflow_$(date +%Y%m%d_%H%M).dump"
TMP="$OUT.partial"
# 어떻게 끝나든 쓰다 만 파일은 지움 - 남으면 디스크를 붙잡아 Postgres까지 멈춤
trap 'rm -f "$TMP"' EXIT
# 강제 종료로 남은 예전 임시 파일 정리
rm -f "$BACKUP_DIR"/evflow_*.dump.partial

# 새 덤프를 만들기 전에 오래된 덤프부터 지움 - 가장 많을 때도 KEEP_COUNT개
list_dumps | tail -n +"$KEEP_COUNT" | xargs -r rm -f --

# 공간이 모자라면 덤프를 시작하지 않음 - 백업 하루 건너뛰기가 수집 중단보다 나음
LAST=$(list_dumps | sed -n 1p)
if [ -n "$LAST" ]; then
  # 직전 덤프의 1.2배 + 여유분 (DB가 매일 커지므로 덤프도 조금씩 커짐)
  NEED_MB=$(( $(stat -c %s "$LAST") * 12 / 10 / 1024 / 1024 + RESERVE_MB ))
  FREE_MB=$(df -Pm "$BACKUP_DIR" | awk 'NR==2 {print $4}')
  if [ "$FREE_MB" -lt "$NEED_MB" ]; then
    fail "디스크 부족 (남음 ${FREE_MB}MB, 필요 ${NEED_MB}MB) - 덤프를 건너뜀"
  fi
fi

# -Fc 커스텀 압축 포맷 - 평문 포맷은 덤프 1개가 DB 크기와 비슷함
# 임시 이름으로 쓰고 성공하면 이름을 바꿈 - 쓰다 만 파일이 정상 덤프로 세어지지 않게
if ! docker compose -f docker-compose.yml exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$TMP"; then
  fail "pg_dump 오류"
fi

# 빈 파일이 정상 백업을 밀어내는 것 방지
if [ ! -s "$TMP" ]; then
  fail "빈 파일"
fi

mv "$TMP" "$OUT"
echo "$(date '+%F %T') 백업 완료 $(basename "$OUT") ($(du -h "$OUT" | cut -f1)), 보관 $(list_dumps | wc -l)개"
