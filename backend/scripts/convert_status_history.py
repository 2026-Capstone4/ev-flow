import argparse
import sys
import time
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import text

from app.collector.status_events import MODELS, VALUE_KEYS
from scripts.restore_pre_switch import get_engine
from scripts.verify_status_events import compare_sql

# 변화 기록 도입(2026-12-24 16:01) 전의 스냅샷 로그(*_status_log)를 변화 기록(*_status_events)으로 변환함
# collector가 저장하는 규칙과 같음: 직전 저장 회차와 값이 다른 충전기만 한 행, 빠진 충전기는 removed 행
# 회차의 collection_runs.saved_at도 채움 - 채워진 구간은 운영자 이용률이 변화 기록으로 셈 (admin.events_cover)
#
# 회차 시작 시각 기준 KST 하루씩 변환 -> 되살린 스냅샷을 스냅샷 로그와 비교 -> 같을 때만 커밋
# 다르면 그날을 롤백하고 멈춤
# saved_at이 빈 회차만 대상이라 중간에 끊겨도 다시 실행하면 이어서 함
# 스냅샷 로그와 현재 상태 테이블은 고치지 않음, collector가 도는 중에 실행해도 됨
# FAILED 회차는 변환하지 않음 (saved_at은 NULL로 둠)
# 도심(city) 회차는 건드리지 않으므로 ml 체크포인트 무효화(invalidate_history)는 부르지 않음
#
#   python scripts/convert_status_history.py                        첫날만 변환해 보고 롤백
#   python scripts/convert_status_history.py --commit               남은 날을 모두 변환
#   python scripts/convert_status_history.py --commit --days 10     대상마다 10일치만
#   서버: docker compose exec api python scripts/convert_status_history.py
KST = ZoneInfo("Asia/Seoul")
SAVED = ("SUCCESS", "PARTIAL")  # 상태 로그를 저장한 회차
SAVED_WITHIN = timedelta(minutes=10)  # 회차 시작부터 저장까지 (실측 최대 3분 30초)
WORK_MEM = "64MB"  # 하루치(서울 약 100만 행) 정렬용 - 서버 메모리 2GB라 크게 잡지 않음
VALUES = ", ".join(VALUE_KEYS)
LAG_VALUES = ", ".join(f"lag({k}) OVER w" for k in VALUE_KEYS)
NULLS = ", ".join("NULL" for _ in VALUE_KEYS)


def pending_range(conn, target: str):
    """변환할 회차의 (첫 시작 시각, 마지막 시작 시각, 회차 수)"""
    return conn.execute(
        text("""
            SELECT min(started_at), max(started_at), count(*) FROM collection_runs
            WHERE target = :t AND status = ANY(:saved) AND saved_at IS NULL
        """),
        {"t": target, "saved": list(SAVED)},
    ).one()


def first_event_run(conn, target: str):
    """collector가 변화 기록을 처음 남긴 회차 (id, 시작 시각) - 모든 충전기를 한 행씩 남김"""
    return conn.execute(
        text("""
            SELECT id, started_at FROM collection_runs
            WHERE target = :t AND status = ANY(:saved) AND saved_at IS NOT NULL
              AND started_at > :last
            ORDER BY started_at
            LIMIT 1
        """),
        {"t": target, "saved": list(SAVED), "last": pending_range(conn, target)[1]},
    ).one_or_none()


def convert(conn, target: str, start: datetime, end: datetime, closing_run: int | None) -> tuple:
    """[start, end)에 시작한 회차를 변환함 - (회차 수, 스냅샷 행 수, 변화 기록 행 수)
    closing_run: 이 구간이 마지막이면 collector가 변화 기록을 처음 남긴 회차
    그 회차에는 이미 전체 기록이 있어, 직전 회차에서 빠진 충전기의 removed 행만 더함"""
    conn.execute(text(f"SET LOCAL work_mem = '{WORK_MEM}'"))
    conn.execute(
        text("CREATE TEMP TABLE conv_runs (id int, no int, saved_at timestamptz) ON COMMIT DROP")
    )
    # no 0 = 직전 저장 회차(비교 기준), 1부터 변환할 회차
    conn.execute(
        text("""
            INSERT INTO conv_runs (id, no)
            (SELECT id, 0 FROM collection_runs
             WHERE target = :t AND status = ANY(:saved) AND started_at < :start
             ORDER BY started_at DESC LIMIT 1)
            UNION ALL
            SELECT id, row_number() OVER (ORDER BY started_at)
            FROM collection_runs
            WHERE target = :t AND status = ANY(:saved)
              AND ((started_at >= :start AND started_at < :end AND saved_at IS NULL)
                   OR id = :closing)
        """),
        {"t": target, "saved": list(SAVED), "start": start, "end": end, "closing": closing_run},
    )
    ids = list(conn.scalars(text("SELECT id FROM conv_runs")))
    low, high = conn.execute(
        text("SELECT min(started_at), max(started_at) FROM collection_runs WHERE id = ANY(:ids)"),
        {"ids": ids},
    ).one()
    # 서울 로그는 회차 인덱스, 휴게소 로그는 수집 시각 인덱스만 있어 두 조건을 함께 줌
    conn.execute(
        text(f"""
            CREATE TEMP TABLE conv_rows ON COMMIT DROP AS
            SELECT r.no, l.collected_at, l.station_id, l.charger_id, {VALUES}
            FROM {target}_status_log l
            JOIN conv_runs r ON r.id = l.collection_run_id
            WHERE l.collection_run_id = ANY(:ids)
              AND l.collected_at >= :low AND l.collected_at < :high
        """),
        {"ids": ids, "low": low, "high": high + SAVED_WITHIN},
    )
    conn.execute(text("ANALYZE conv_rows"))
    # 회차마다 저장 시각이 하나여야 변화 기록으로 되살릴 수 있음
    conn.execute(
        text("""
            UPDATE conv_runs r SET saved_at = x.saved_at
            FROM (SELECT no, min(collected_at) AS saved_at FROM conv_rows
                  GROUP BY no HAVING min(collected_at) = max(collected_at)) x
            WHERE r.no = x.no
        """)
    )
    odd = conn.scalars(text("SELECT id FROM conv_runs WHERE saved_at IS NULL")).all()
    if odd:
        raise SystemExit(
            f"[{target}] 상태 로그가 없거나 저장 시각이 여러 개인 회차: {odd[:5]} - 멈춤"
        )

    events = conn.execute(
        text(f"""
            WITH rows AS (
                SELECT *,
                    lag(no) OVER w AS prev_no,
                    lead(no) OVER w AS next_no,
                    ({VALUES}) IS DISTINCT FROM ({LAG_VALUES}) AS differs
                FROM conv_rows
                WINDOW w AS (PARTITION BY station_id, charger_id ORDER BY no)
            )
            INSERT INTO {target}_status_events
                (station_id, charger_id, {VALUES}, removed, collected_at, collection_run_id)
            SELECT s.station_id, s.charger_id, {VALUES}, false, r.saved_at, r.id
            FROM rows s JOIN conv_runs r ON r.no = s.no
            WHERE s.no > 0 AND r.id IS DISTINCT FROM :closing
              AND (s.differs OR s.prev_no IS DISTINCT FROM s.no - 1)
            UNION ALL
            -- 다음 회차에 없는 충전기 - 그 회차부터 빠짐
            SELECT s.station_id, s.charger_id, {NULLS}, true, r.saved_at, r.id
            FROM rows s JOIN conv_runs r ON r.no = s.no + 1
            WHERE s.next_no IS DISTINCT FROM s.no + 1
        """),
        {"closing": closing_run},
    ).rowcount
    runs = conn.execute(
        text("""
            UPDATE collection_runs c SET saved_at = r.saved_at
            FROM conv_runs r
            WHERE r.id = c.id AND r.no > 0 AND c.saved_at IS NULL
        """)
    ).rowcount
    rows = conn.scalar(
        text("""
            SELECT count(*) FROM conv_rows s JOIN conv_runs r ON r.no = s.no
            WHERE s.no > 0 AND r.id IS DISTINCT FROM :closing
        """),
        {"closing": closing_run},
    )
    return runs, rows, events


def convert_target(conn, target: str, days: int | None, commit: bool) -> bool:
    first, last, count = pending_range(conn, target)
    if not count:
        print(f"[{target}] 변환할 회차 없음")
        return True
    closing = first_event_run(conn, target)
    if closing is None:
        raise SystemExit(f"[{target}] 변화 기록을 남긴 회차가 없음 - 새 collector를 먼저 배포할 것")
    broken = conn.scalar(
        text("""
            SELECT count(*) FROM collection_runs
            WHERE target = :t AND saved_at IS NOT NULL
              AND started_at > :first AND started_at < :last
        """),
        {"t": target, "first": first, "last": last},
    )
    if broken:
        # 이전 collector로 되돌렸던 구간 - 뒤쪽 변화 기록이 이 구간을 모르고 남아 끼워 넣을 수 없음
        raise SystemExit(f"[{target}] 변화 기록 사이에 빈 회차가 있음 - 멈춤")
    day: date = first.astimezone(KST).date()
    last_day = last.astimezone(KST).date()
    print(f"[{target}] 변환할 회차 {count:,} ({day} ~ {last_day})")
    done = total_rows = total_events = 0
    compare = text(compare_sql(target))
    while day <= last_day and (days is None or done < days):
        start = datetime.combine(day, datetime.min.time(), KST)
        end = start + timedelta(days=1)
        started = time.monotonic()
        runs, rows, events = convert(
            conn, target, start, end, closing.id if day == last_day else None
        )
        converted = time.monotonic()
        # 자정을 넘겨 저장된 회차는 다음 날 저장분에 들어가 여유를 더해 비교함
        r = conn.execute(compare, {"start": start, "end": end + SAVED_WITHIN}).one()
        same = not (r.only_rebuilt or r.only_snapshot) and r.runs >= runs
        print(
            f"[{target}] {day} 회차 {runs}, 스냅샷 {rows:,}행 -> 변화 기록 {events:,}행, "
            f"다른 행 {r.only_rebuilt + r.only_snapshot} "
            f"(변환 {converted - started:.1f}초, 비교 {time.monotonic() - converted:.1f}초)",
            flush=True,
        )
        if not same:
            conn.rollback()
            print(f"  재구성에만: {r.rebuilt_sample}\n  스냅샷에만: {r.snapshot_sample}")
            print("  다른 행이 있어 이날을 되돌리고 멈춤")
            return False
        if not commit:
            conn.rollback()
            print("  변환해 보기만 함 - 적용하려면 --commit")
            return True
        conn.commit()
        done += 1
        total_rows += rows
        total_events += events
        day += timedelta(days=1)
    left = pending_range(conn, target)[2]
    conn.rollback()
    ratio = total_events / total_rows if total_rows else 0
    print(
        f"[{target}] {done}일 변환 - 스냅샷 {total_rows:,}행 -> 변화 기록 {total_events:,}행"
        f"({ratio:.1%}), 남은 회차 {left:,}"
    )
    return True


def main():
    parser = argparse.ArgumentParser(description="과거 스냅샷 로그를 변화 기록으로 변환")
    parser.add_argument("--db", help="생략하면 DATABASE_URL의 DB")
    parser.add_argument("--target", choices=sorted(MODELS), help="생략하면 두 대상 모두")
    parser.add_argument("--days", type=int, help="대상마다 변환할 날 수, 생략하면 끝까지")
    parser.add_argument("--commit", action="store_true", help="없으면 첫날만 해 보고 롤백")
    args = parser.parse_args()
    with get_engine(args.db).connect() as conn:
        for target in [args.target] if args.target else MODELS:
            if not convert_target(conn, target, args.days, args.commit):
                sys.exit(1)


if __name__ == "__main__":
    main()
