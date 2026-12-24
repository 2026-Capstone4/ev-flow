import argparse
import sys
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import text

from app.collector.status_events import MODELS, VALUE_KEYS, rebuild_sql
from scripts.restore_pre_switch import get_engine

# 변화 기록(*_status_events)으로 다시 만든 회차별 스냅샷이 스냅샷 로그(*_status_log)와 같은지 확인함
# 두 곳에 함께 쓰는 동안 쌓인 회차를 KST 하루씩 비교 - 한쪽에만 있는 행이 모두 0이어야 읽기를 옮김
# 마지막 저장 회차의 스냅샷과 현재 상태 테이블(*_current_status)도 비교
# 읽기만 함 - 회차는 상태 기록과 한 트랜잭션으로 커밋되므로 collector가 도는 중에 실행해도 됨
# 하루치마다 트랜잭션을 끝내 파티션 만들기(03:50 KST)를 오래 막지 않음
# 서울 하루치(약 100만 행)를 양쪽으로 비교하느라 DB 임시 파일을 수백 MB 쓸 수 있음
#
#   python scripts/verify_status_events.py                     변화 기록 첫날부터 오늘까지, 두 대상 모두
#   python scripts/verify_status_events.py --target live --since 2026-12-19 --until 2026-12-20
#   서버: docker compose exec api python scripts/verify_status_events.py
KST = ZoneInfo("Asia/Seoul")
COLUMNS = ", ".join(("station_id", "charger_id", *VALUE_KEYS, "collected_at", "collection_run_id"))
VALUES = ", ".join(("station_id", "charger_id", *VALUE_KEYS))
SAMPLE_ROWS = 3  # 다를 때 양쪽에서 보여 줄 행 수


def compare_sql(target: str) -> str:
    # 스냅샷 쪽은 수집 시각 범위로도 좁힘 - 휴게소 로그에는 회차 인덱스가 없고 수집 시각 인덱스만 있음
    return f"""
        WITH runs AS (
            SELECT id FROM collection_runs
            WHERE target = '{target}' AND saved_at >= :start AND saved_at < :end
        ),
        rebuilt AS ({rebuild_sql(target)}),
        snapshot AS (
            SELECT {COLUMNS}
            FROM {target}_status_log
            WHERE collected_at >= :start AND collected_at < :end
              AND collection_run_id IN (SELECT id FROM runs)
        ),
        only_rebuilt AS (SELECT * FROM rebuilt EXCEPT ALL SELECT * FROM snapshot),
        only_snapshot AS (SELECT * FROM snapshot EXCEPT ALL SELECT * FROM rebuilt)
        SELECT
            (SELECT count(*) FROM runs) AS runs,
            (SELECT count(*) FROM snapshot) AS snapshot_rows,
            (SELECT count(*) FROM only_rebuilt) AS only_rebuilt,
            (SELECT count(*) FROM only_snapshot) AS only_snapshot,
            (SELECT json_agg(x) FROM (SELECT * FROM only_rebuilt LIMIT {SAMPLE_ROWS}) x)
                AS rebuilt_sample,
            (SELECT json_agg(x) FROM (SELECT * FROM only_snapshot LIMIT {SAMPLE_ROWS}) x)
                AS snapshot_sample
    """


def current_sql(target: str) -> str:
    return f"""
        WITH last_run AS (
            SELECT id, saved_at FROM collection_runs
            WHERE target = '{target}' AND saved_at IS NOT NULL
            ORDER BY saved_at DESC
            LIMIT 1
        ),
        snapshot AS (
            SELECT {VALUES}
            FROM {target}_status_log
            WHERE collected_at = (SELECT saved_at FROM last_run)
              AND collection_run_id = (SELECT id FROM last_run)
        ),
        cur AS (SELECT {VALUES} FROM {target}_current_status)
        SELECT
            (SELECT id FROM last_run) AS run_id,
            (SELECT count(*) FROM cur) AS current_rows,
            (SELECT count(*) FROM (SELECT * FROM cur EXCEPT ALL SELECT * FROM snapshot) a)
            + (SELECT count(*) FROM (SELECT * FROM snapshot EXCEPT ALL SELECT * FROM cur) b)
                AS diff
    """


def verify(conn, target: str, since: date | None, until: date) -> bool:
    first = conn.execute(text(f"SELECT min(collected_at) FROM {target}_status_events")).scalar()
    if first is None:
        print(f"[{target}] 변화 기록 없음 - 건너뜀")
        return True
    day = since or first.astimezone(KST).date()
    compare = text(compare_sql(target))
    runs = rows = diff = 0
    while day <= until:
        start = datetime.combine(day, datetime.min.time(), KST)
        started = time.monotonic()
        r = conn.execute(compare, {"start": start, "end": start + timedelta(days=1)}).one()
        conn.rollback()
        print(
            f"[{target}] {day} 회차 {r.runs}, 스냅샷 {r.snapshot_rows:,}행, "
            f"재구성에만 {r.only_rebuilt}, 스냅샷에만 {r.only_snapshot} "
            f"({time.monotonic() - started:.1f}초)"
        )
        if r.only_rebuilt or r.only_snapshot:
            print(f"  재구성에만: {r.rebuilt_sample}")
            print(f"  스냅샷에만: {r.snapshot_sample}")
        runs += r.runs
        rows += r.snapshot_rows
        diff += r.only_rebuilt + r.only_snapshot
        day += timedelta(days=1)
    c = conn.execute(text(current_sql(target))).one()
    conn.rollback()
    print(f"[{target}] 합계 회차 {runs:,}, 스냅샷 {rows:,}행, 다른 행 {diff}")
    print(
        f"[{target}] 현재 상태 {c.current_rows:,}행, 마지막 저장 회차(run {c.run_id})와 다른 행 {c.diff}"
    )
    return diff == 0 and c.diff == 0


def main():
    parser = argparse.ArgumentParser(description="변화 기록으로 다시 만든 스냅샷 검증")
    parser.add_argument("--db", help="생략하면 DATABASE_URL의 DB")
    parser.add_argument("--target", choices=sorted(MODELS), help="생략하면 두 대상 모두")
    parser.add_argument(
        "--since", type=date.fromisoformat, help="KST 날짜, 생략하면 변화 기록 첫날"
    )
    parser.add_argument("--until", type=date.fromisoformat, help="KST 날짜(포함), 생략하면 오늘")
    args = parser.parse_args()
    until = args.until or datetime.now(KST).date()
    ok = True
    with get_engine(args.db).connect() as conn:
        for target in [args.target] if args.target else MODELS:
            ok = verify(conn, target, args.since, until) and ok
    print("모두 같음" if ok else "다른 행 있음 - 읽기를 옮기기 전에 원인 확인")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
