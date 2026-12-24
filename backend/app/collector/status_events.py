"""바뀐 순간만 저장하는 상태 기록 - 서울 실시간(live), 휴게소(service_area)

collector는 회차마다 대상 충전기 전체의 값(스냅샷)을 들고 있음
직전에 저장한 값과 다른 충전기만 *_status_events에 남기고 *_current_status를 고침
회차 R의 상태 = 충전기별로 collected_at <= R.saved_at인 마지막 행 (removed면 그 회차에 없음)
마포(city)는 ml_read 뷰와 체크포인트가 스냅샷 형식에 묶여 있어 스냅샷 로그만 씀
"""

from datetime import date, datetime

from sqlalchemy import delete, insert, text, tuple_
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.db.models import (
    LiveCurrentStatus,
    LiveStatusEvent,
    ServiceAreaCurrentStatus,
    ServiceAreaStatusEvent,
)

# collection_runs.target -> (변화 기록 모델, 현재 상태 모델)
MODELS = {
    "live": (LiveStatusEvent, LiveCurrentStatus),
    "service_area": (ServiceAreaStatusEvent, ServiceAreaCurrentStatus),
}
VALUE_KEYS = (
    "stat",
    "stat_upd_dt",
    "last_charge_start_dt",
    "last_charge_end_dt",
    "current_charge_start_dt",
)
# 이번 달과 그 뒤 두 달 치 파티션을 미리 만들어 둠 - 만드는 작업이 한동안 실패해도 다음 달 첫 회차가 막히지 않게
MONTHS_AHEAD = 2
# 파티션을 만들 때 부모 테이블 잠금을 기다리는 상한
# 긴 조회가 잠금을 잡고 있으면 그 뒤로 수집과 조회가 줄을 서므로, 오래 기다리지 않고 다음 날 다시 만듦
LOCK_TIMEOUT = "5s"

Key = tuple[str, str]  # (station_id, charger_id)


def diff(
    current: dict[Key, dict], snapshot: dict[Key, dict], known: set[Key]
) -> tuple[dict[Key, dict], list[Key]]:
    """(이번 회차에 남길 값, 이번 회차부터 빠진 충전기)
    current: 직전에 저장한 값 (현재 상태 테이블과 같음)
    snapshot: 이번 회차 스냅샷 (스냅샷 로그에 쓰는 값과 같음)
    known: 충전기 테이블에 있는 충전기
    정리 스크립트로 지운 충전기는 기록도 함께 지워져서 빠짐 행을 남기지 않음 (FK)"""
    changed = {k: v for k, v in snapshot.items() if current.get(k) != v}
    removed = [k for k in current if k not in snapshot and k in known]
    return changed, removed


def load_current(db, target: str) -> dict[Key, dict]:
    """현재 상태 테이블 - collector가 재시작할 때 직전에 저장한 값으로 읽음"""
    model = MODELS[target][1]
    return {
        (r.station_id, r.charger_id): {k: getattr(r, k) for k in VALUE_KEYS}
        for r in db.query(model).all()
    }


def save(
    db,
    target: str,
    changed: dict[Key, dict],
    removed: list[Key],
    collected_at: datetime,
    run_id: int,
) -> None:
    """변화 기록을 남기고 현재 상태를 고침
    커밋은 호출한 쪽이 스냅샷 로그, 회차 결과와 한 트랜잭션으로 함"""
    event_model, current_model = MODELS[target]
    run = {"collected_at": collected_at, "collection_run_id": run_id}
    if changed:
        rows = [
            {"station_id": s, "charger_id": c, **values, **run}
            for (s, c), values in changed.items()
        ]
        db.execute(insert(event_model), rows)
        upsert = pg_insert(current_model)
        db.execute(
            upsert.on_conflict_do_update(
                index_elements=["station_id", "charger_id"],
                set_={
                    k: upsert.excluded[k]
                    for k in (*VALUE_KEYS, "collected_at", "collection_run_id")
                },
            ),
            rows,
        )
    if removed:
        db.execute(
            insert(event_model),
            [{"station_id": s, "charger_id": c, "removed": True, **run} for s, c in removed],
        )
        db.execute(
            delete(current_model).where(
                tuple_(current_model.station_id, current_model.charger_id).in_(removed)
            )
        )


def next_month(d: date) -> date:
    return date(d.year + d.month // 12, d.month % 12 + 1, 1)


def months_ahead(today: date, count: int = MONTHS_AHEAD) -> list[date]:
    """이번 달부터 count달 뒤까지 각 달의 1일"""
    months = [today.replace(day=1)]
    for _ in range(count):
        months.append(next_month(months[-1]))
    return months


def ensure_partitions(db, today: date) -> list[str]:
    """이번 달부터 MONTHS_AHEAD달 뒤까지 없는 파티션을 만들고 만든 이름을 돌려줌
    경계는 KST 달 (마이그레이션 f388b78d75b7과 같음)
    파티션마다 커밋해 부모 테이블 잠금을 짧게 잡음"""
    created = []
    for target in MODELS:
        for month in months_ahead(today):
            name = f"{target}_status_events_{month:%Y%m}"
            if db.execute(text("SELECT to_regclass(:name)"), {"name": name}).scalar() is not None:
                continue
            db.execute(text(f"SET LOCAL lock_timeout = '{LOCK_TIMEOUT}'"))
            db.execute(
                text(
                    f"CREATE TABLE {name} PARTITION OF {target}_status_events "
                    f"FOR VALUES FROM ('{month} 00:00+09') TO ('{next_month(month)} 00:00+09')"
                )
            )
            db.commit()
            created.append(name)
    return created


def rebuild_sql(target: str) -> str:
    """회차별 스냅샷을 변화 기록으로 다시 만드는 SQL - 컬럼은 스냅샷 로그와 같음 (id 없음)
    :start <= saved_at < :end인 회차만, 충전기마다 :start 전 마지막 기록을 첫 상태로 씀
    변화 구간과 회차를 범위 조건으로 이어 붙이므로 하루 정도씩 끊어 부를 것"""
    if target not in MODELS:
        raise ValueError(f"변화 기록이 없는 대상: {target}")
    return f"""
        WITH runs AS MATERIALIZED (
            SELECT id, saved_at
            FROM collection_runs
            WHERE target = '{target}' AND saved_at >= :start AND saved_at < :end
        ),
        events AS (
            SELECT prev.*
            FROM {target}_chargers c
            CROSS JOIN LATERAL (
                SELECT *
                FROM {target}_status_events e
                WHERE e.station_id = c.station_id
                  AND e.charger_id = c.charger_id
                  AND e.collected_at < :start
                ORDER BY e.collected_at DESC
                LIMIT 1
            ) prev
            UNION ALL
            SELECT *
            FROM {target}_status_events
            WHERE collected_at >= :start AND collected_at < :end
        ),
        spans AS (
            SELECT
                *,
                lead(collected_at, 1, CAST('infinity' AS timestamptz)) OVER (
                    PARTITION BY station_id, charger_id ORDER BY collected_at
                ) AS valid_to
            FROM events
        )
        SELECT
            s.station_id, s.charger_id, s.stat, s.stat_upd_dt, s.last_charge_start_dt,
            s.last_charge_end_dt, s.current_charge_start_dt,
            r.saved_at AS collected_at, r.id AS collection_run_id
        FROM spans s
        JOIN runs r ON r.saved_at >= s.collected_at AND r.saved_at < s.valid_to
        WHERE NOT s.removed
    """
