import argparse
import csv
import gzip
import sys
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import text

from app.collector.status_events import rebuild_sql
from app.services.status import UNSTABLE_CHARGERS
from scripts.restore_pre_switch import SWITCH_AT, get_engine

# AI 팀 전달용 데이터 추출 - 테이블별 CSV(상태 기록은 gzip)로 저장함 (AI-05)
# 도심은 예측·추천 대상만(버스 전용 chgerType 11 제외), 휴게소는 대조군(천안 9 statId)만 내보냄 -
# 휴게소 수집을 전국으로 넓혀도(11/23) 전달하는 데이터셋 범위는 그대로 둠
# 원래 컬럼에 is_restored·is_failed_cycle(상태 기록)·data_flag(충전기)만 추가 - 컬럼 설명은 docs/database.md
# 시각은 모두 UTC(+00) - 피처 생성 시 KST로 변환 (BE-09)
# 휴게소 상태 기록은 변화 기록(service_area_status_events)으로 회차별 행을 다시 만듦
# 그래서 id는 비어 있고, 실패 회차(FAILED)의 행은 없음 - 과거 변환(convert_status_history.py)을 마친 DB에서만 실행됨
BUS_ONLY_TYPE = "11"
ALWAYS_DOWN_RATIO = (
    0.9  # 기간 중 이 비율 이상이 통신이상·운영중지·점검중·미확인이면 상시 고장으로 표시
)
DOWN_STATS = ("1", "4", "5", "9")
# 대상 -> 회차별 상태 행을 읽는 테이블 (휴게소는 rebuild_control_log가 만드는 임시 테이블)
LOG_TABLES = {"city": "city_status_log", "service_area": "control_status_log"}
CONTROL_MAPPING_PATH = Path(__file__).resolve().parent.parent / "data" / "rest_area_mapping.csv"


def control_station_ids() -> list[str]:
    """휴게소 대조군 statId - import_rest_areas.py가 휴게소명 · 방향을 채우는 목록과 같음"""
    with open(CONTROL_MAPPING_PATH, encoding="utf-8-sig") as f:
        return sorted({row["statId"] for row in csv.DictReader(f)})


def target_filter(prefix: str) -> str:
    # 도심은 버스 전용 제외(휴게소엔 해당 타입이 없음), 휴게소는 대조군만
    if prefix == "city":
        return f"c.charger_type <> '{BUS_ONLY_TYPE}'"
    return "c.station_id = any(%(control_ids)s)"


def rebuild_control_log(conn, control_ids: list[str]) -> None:
    """휴게소 대조군의 회차별 상태 행을 변화 기록으로 다시 만들어 임시 테이블에 담음
    컬럼 순서는 스냅샷 로그(service_area_status_log)와 같음, 하루씩 끊는 이유는 rebuild_sql 설명 참고"""
    first, last, pending = conn.execute(
        text("""
            select min(saved_at), max(saved_at),
                   count(*) filter (where saved_at is null and status in ('SUCCESS', 'PARTIAL'))
            from collection_runs where target = 'service_area'
        """)
    ).one()
    if pending or first is None:
        raise SystemExit(
            f"변화 기록으로 변환하지 않은 휴게소 회차 {pending:,}개 - "
            "scripts/convert_status_history.py를 먼저 실행할 것"
        )
    conn.execute(
        text("""
            create temp table control_status_log (
                id bigint, station_id text, charger_id text, stat text, stat_upd_dt timestamptz,
                last_charge_start_dt timestamptz, last_charge_end_dt timestamptz,
                current_charge_start_dt timestamptz, collected_at timestamptz,
                collection_run_id integer
            )
        """)
    )
    fill = text(f"""
        insert into control_status_log
        select null, r.* from ({rebuild_sql("service_area")}) r
        where r.station_id = any(:control_ids)
    """)
    while first <= last:
        end = first + timedelta(days=1)
        conn.execute(fill, {"start": first, "end": end, "control_ids": control_ids})
        first = end


def queries(prefix: str) -> dict[str, str]:
    where = target_filter(prefix)
    log = LOG_TABLES[prefix]
    return {
        f"{prefix}_stations.csv": f"""
            select s.* from {prefix}_stations s
            where s.station_id in (select c.station_id from {prefix}_chargers c where {where})
            order by s.station_id
        """,
        f"{prefix}_chargers.csv": f"""
            select c.*,
                   case when c.station_id || '-' || c.charger_id = any(%(unstable)s) then 'unstable'
                        when d.down_ratio >= %(down_ratio)s then 'always_down'
                        else '' end as data_flag
            from {prefix}_chargers c
            left join (
                select station_id, charger_id, avg((stat = any(%(down_stats)s))::int) as down_ratio
                from {log} group by station_id, charger_id
            ) d using (station_id, charger_id)
            where {where}
            order by c.station_id, c.charger_id
        """,
        f"{prefix}_status_log.csv.gz": f"""
            select l.*, l.collected_at < %(switch_at)s as is_restored,
                   coalesce(r.status = 'FAILED', false) as is_failed_cycle
            from {log} l
            join {prefix}_chargers c using (station_id, charger_id)
            left join collection_runs r on r.id = l.collection_run_id
            where {where}
            order by l.station_id, l.charger_id, l.collected_at
        """,
        # 상태 기록이 없는 회차(Status 호출 실패)도 여기엔 남음 - 5분 격자의 빈칸이 결측인지 구분용
        f"{prefix}_collection_runs.csv": f"""
            select * from collection_runs where target = '{prefix}' order by started_at
        """,
    }


def export(db_name: str | None, out_dir: str):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    params = {
        # SQL any()에 넘기려고 리스트로 바꿈 (목록은 app/services/status.py)
        "unstable": sorted(UNSTABLE_CHARGERS),
        "down_ratio": ALWAYS_DOWN_RATIO,
        "down_stats": list(DOWN_STATS),
        "switch_at": SWITCH_AT,
        "control_ids": control_station_ids(),
    }
    with get_engine(db_name).connect() as conn:
        conn.execute(text("set time zone 'UTC'"))  # 시각 출력을 UTC로 고정
        rebuild_control_log(conn, params["control_ids"])
        cur = conn.connection.cursor()  # COPY로 대량 행을 바로 파일에 씀
        for prefix in LOG_TABLES:
            for name, sql in queries(prefix).items():
                copy_sql = cur.mogrify(f"copy ({sql}) to stdout with csv header", params).decode()
                path = out / name
                opener = gzip.open if name.endswith(".gz") else open
                with opener(path, "wt", encoding="utf-8", newline="") as f:
                    cur.copy_expert(copy_sql, f)
                print(f"{name}: {cur.rowcount:,}행")


def main():
    parser = argparse.ArgumentParser(description="AI 팀 전달용 데이터 추출")
    parser.add_argument("--db", help="생략하면 DATABASE_URL의 DB")
    parser.add_argument("--out", required=True, help="CSV를 저장할 폴더")
    args = parser.parse_args()
    export(args.db, args.out)


if __name__ == "__main__":
    main()
