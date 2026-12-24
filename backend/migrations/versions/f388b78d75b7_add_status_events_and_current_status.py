"""상태 변화 기록과 현재 상태 테이블 추가 - 서울 실시간, 휴게소를 바뀐 순간만 저장

Revision ID: f388b78d75b7
Revises: 13235af17ecf
Create Date: 2026-12-18 00:00:00.000000

"""

from collections.abc import Sequence
from datetime import date

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f388b78d75b7"
down_revision: str | None = "13235af17ecf"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# 서울 실시간(live)과 휴게소(service_area)는 회차마다 전체 충전기를 저장해 하루 약 350MB씩 늘어남
# 직전 회차와 값이 다른 행은 서울 6.5%, 휴게소 15.5%뿐 (2026-12-16 실측)
# 바뀐 순간만 저장하고, 회차 기록(collection_runs.saved_at)과 합쳐 5분 스냅샷을 다시 만듦
# 마포(city)는 ml_read 뷰와 체크포인트가 스냅샷 형식에 묶여 있어 그대로 둠
TARGETS = ("live", "service_area")
# 처음 만드는 월별 파티션 - 휴게소 로그가 2026-09-23부터라 9월부터 (과거 변환용)
# 그 뒤 달은 collector가 시작할 때와 매일 미리 만듦
FIRST_MONTH = date(2026, 9, 1)
LAST_MONTH = date(2027, 3, 1)
VALUE_COLUMNS = """
    stat varchar(5),
    stat_upd_dt timestamptz,
    last_charge_start_dt timestamptz,
    last_charge_end_dt timestamptz,
    current_charge_start_dt timestamptz,
"""


def next_month(d: date) -> date:
    return date(d.year + d.month // 12, d.month % 12 + 1, 1)


def upgrade() -> None:
    # 회차가 상태 로그를 저장한 시각 - 스냅샷 행의 collected_at과 같은 값
    # 바뀐 순간만 저장하면 변화 없는 회차는 행이 없어서, 스냅샷을 다시 만들 회차와 시각을 여기에 남김
    # NULL이면 상태 로그를 저장하지 않은 회차 (FAILED, 이 컬럼 도입 전 회차는 과거 변환 때 채움)
    op.add_column("collection_runs", sa.Column("saved_at", sa.DateTime(timezone=True)))
    for t in TARGETS:
        # 파티션 테이블의 기본 키에는 파티션 키(collected_at)가 들어가야 함
        # 한 회차에 충전기당 한 행이라 (충전소, 충전기, 시각)으로 유일 - 충전기별 시점 조회도 이 인덱스로 함
        # removed: 이 회차부터 수집 대상에서 빠짐 (값 컬럼은 NULL), 다시 들어오면 새 행으로 시작
        op.execute(
            f"""
            CREATE TABLE {t}_status_events (
                station_id varchar(20) NOT NULL,
                charger_id varchar(10) NOT NULL,
                {VALUE_COLUMNS}
                removed boolean NOT NULL DEFAULT false,
                collected_at timestamptz NOT NULL,
                collection_run_id integer NOT NULL REFERENCES collection_runs (id),
                PRIMARY KEY (station_id, charger_id, collected_at),
                FOREIGN KEY (station_id, charger_id) REFERENCES {t}_chargers (station_id, charger_id)
            ) PARTITION BY RANGE (collected_at)
            """
        )
        month = FIRST_MONTH
        while month <= LAST_MONTH:
            nxt = next_month(month)
            # 경계는 KST 달 - 운영자 화면과 보관 단위를 한국 날짜에 맞춤
            op.execute(
                f"CREATE TABLE {t}_status_events_{month:%Y%m} PARTITION OF {t}_status_events "
                f"FOR VALUES FROM ('{month} 00:00+09') TO ('{nxt} 00:00+09')"
            )
            month = nxt
        # 운영자 집계, 스냅샷 재구성처럼 시간 구간으로 읽을 때
        op.create_index(f"ix_{t}_status_events_collected", f"{t}_status_events", ["collected_at"])
        # 충전기당 한 행 - 지도 API와 collector 재시작이 읽음, 값이 바뀔 때만 고침
        # collected_at, collection_run_id는 지금 값을 처음 저장한 회차 (마지막 변화)
        op.execute(
            f"""
            CREATE TABLE {t}_current_status (
                station_id varchar(20) NOT NULL,
                charger_id varchar(10) NOT NULL,
                {VALUE_COLUMNS}
                collected_at timestamptz NOT NULL,
                collection_run_id integer NOT NULL REFERENCES collection_runs (id),
                PRIMARY KEY (station_id, charger_id),
                FOREIGN KEY (station_id, charger_id) REFERENCES {t}_chargers (station_id, charger_id)
            )
            """
        )


def downgrade() -> None:
    for t in TARGETS:
        op.drop_table(f"{t}_current_status")
        # 부모를 지우면 월별 파티션도 함께 지워짐
        op.drop_table(f"{t}_status_events")
    op.drop_column("collection_runs", "saved_at")
