"""상태 변화 기록의 수집 시각 인덱스를 BRIN으로 바꿈 - 충전기별 마지막 기록 조회가 테이블을 거꾸로 훑지 않게

Revision ID: a7c1e5d20b94
Revises: f388b78d75b7
Create Date: 2026-12-29 16:10:00.000000

"""

from collections.abc import Sequence

from alembic import op

revision: str = "a7c1e5d20b94"
down_revision: str | None = "f388b78d75b7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# 충전기마다 어느 시각 전의 마지막 기록을 찾을 때(ORDER BY collected_at DESC LIMIT 1) 플래너가 기본 키 대신
# collected_at B-tree를 거꾸로 읽음 - 기록이 없거나 오래된 충전기는 테이블 끝까지 훑어 휴게소 한 시간 집계가 7.5초
# BRIN은 정렬 순서를 주지 못해 이 조회에 쓰일 수 없고(기본 키를 씀, 6ms), 시간 구간 조회에는 그대로 쓰임
# 기록은 시각 순서로 쌓이므로 BRIN에 맞고 크기도 거의 없음
TARGETS = ("live", "service_area")


def upgrade() -> None:
    for target in TARGETS:
        op.drop_index(f"ix_{target}_status_events_collected", table_name=f"{target}_status_events")
        op.create_index(
            f"ix_{target}_status_events_collected",
            f"{target}_status_events",
            ["collected_at"],
            postgresql_using="brin",
            postgresql_with={"pages_per_range": 16, "autosummarize": "on"},
        )


def downgrade() -> None:
    for target in TARGETS:
        op.drop_index(f"ix_{target}_status_events_collected", table_name=f"{target}_status_events")
        op.create_index(
            f"ix_{target}_status_events_collected", f"{target}_status_events", ["collected_at"]
        )
