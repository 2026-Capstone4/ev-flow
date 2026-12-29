import os
from datetime import UTC, date, datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from sqlalchemy.dialects import postgresql

# app.config가 import 시점에 필수 설정을 읽음 - .env가 없는 환경(CI)에서도 돌도록 가짜 값을 넣음
os.environ.setdefault("DATABASE_URL", "postgresql+psycopg2://test:test@localhost:5432/test")
os.environ.setdefault("EV_SERVICE_KEY", "test")

from app.collector import scheduler, status_events  # noqa: E402
from app.collector.scheduler import JOBS, RegionCollector  # noqa: E402
from app.db.models import (  # noqa: E402
    CollectionRun,
    LiveCharger,
    LiveCurrentStatus,
    LiveStatusLog,
)

A = ("ST1", "01")
B = ("ST1", "02")
C = ("ST2", "01")
D = ("ST3", "01")
T = datetime(2026, 12, 18, 1, 0, tzinfo=UTC)


def values(stat, upd=T):
    return {
        "stat": stat,
        "stat_upd_dt": upd,
        "last_charge_start_dt": None,
        "last_charge_end_dt": None,
        "current_charge_start_dt": None,
    }


class Query:
    """db.query(...) 체인 흉내 - filter, order_by는 그대로 넘김"""

    def __init__(self, rows):
        self.rows = rows

    def filter(self, *args):
        return self

    def order_by(self, *args):
        return self

    def first(self):
        return self.rows[0] if self.rows else None

    def all(self):
        return self.rows


# --- 바뀐 충전기만 고르기 ---


def test_diff_keeps_changed_new_and_removed_only():
    gone = ("ST9", "01")  # 정리 스크립트가 충전기 테이블에서 지운 충전기
    current = {A: values("2"), B: values("2"), C: values("3"), gone: values("2")}
    snapshot = {A: values("2"), B: values("3"), D: values("2")}
    changed, removed = status_events.diff(current, snapshot, known={A, B, C, D})
    assert changed == {B: values("3"), D: values("2")}  # 값이 같은 A는 남기지 않음
    assert removed == [C]  # 지운 충전기는 FK 때문에 빠짐 행을 남기지 않음


def test_diff_counts_heartbeat_as_change():
    # statUpdDt만 바뀐 하트비트도 남겨야 스냅샷을 그대로 되살림
    snapshot = {A: values("2", T + timedelta(minutes=5))}
    assert status_events.diff({A: values("2")}, snapshot, known={A}) == (snapshot, [])


def test_diff_same_instant_in_other_timezone_is_not_a_change():
    # DB에서 읽은 값과 API에서 받은 값은 시간대 표기가 달라도 같은 시각이면 같은 값
    current = {A: values("2", T.astimezone(timezone(timedelta(hours=9))))}
    assert status_events.diff(current, {A: values("2")}, known={A}) == ({}, [])


def test_load_current_reads_last_saved_values():
    row = SimpleNamespace(
        station_id="ST1", charger_id="01", collected_at=T, collection_run_id=3, **values("2")
    )
    db = SimpleNamespace(query=lambda model: Query([row]))
    assert status_events.load_current(db, "live") == {A: values("2")}


# --- 저장 ---


class RecordingDb:
    def __init__(self):
        self.calls = []

    def execute(self, stmt, params=None):
        self.calls.append((str(stmt.compile(dialect=postgresql.dialect())), params))


def test_save_writes_events_upserts_current_and_deletes_removed():
    db = RecordingDb()
    status_events.save(db, "live", {A: values("3")}, [C], T, 7)
    (events, rows), (upsert, upsert_rows), (gone, gone_rows), (delete, _) = db.calls
    row = {
        "station_id": "ST1",
        "charger_id": "01",
        **values("3"),
        "collected_at": T,
        "collection_run_id": 7,
    }
    assert events.startswith("INSERT INTO live_status_events ")
    assert rows == upsert_rows == [row]
    assert upsert.startswith("INSERT INTO live_current_status ")
    assert "ON CONFLICT (station_id, charger_id) DO UPDATE SET" in upsert
    for column in (*status_events.VALUE_KEYS, "collected_at", "collection_run_id"):
        assert f"{column} = excluded.{column}" in upsert
    # 빠진 충전기는 값 없이 removed 행만 남기고 현재 상태에서 지움
    assert gone.startswith("INSERT INTO live_status_events ")
    assert gone_rows == [
        {
            "station_id": "ST2",
            "charger_id": "01",
            "removed": True,
            "collected_at": T,
            "collection_run_id": 7,
        }
    ]
    assert delete.startswith(
        "DELETE FROM live_current_status "
        "WHERE (live_current_status.station_id, live_current_status.charger_id) IN"
    )


def test_save_does_nothing_without_changes():
    db = RecordingDb()
    status_events.save(db, "service_area", {}, [], T, 7)
    assert db.calls == []


# --- 월별 파티션 ---


def test_months_ahead_crosses_year():
    assert status_events.months_ahead(date(2026, 12, 18)) == [
        date(2026, 12, 1),
        date(2027, 1, 1),
        date(2027, 2, 1),
    ]
    assert status_events.months_ahead(date(2027, 11, 30))[-1] == date(2028, 1, 1)


class PartitionDb:
    def __init__(self, existing):
        self.existing = existing
        self.sql = []
        self.commits = 0

    def execute(self, stmt, params=None):
        self.sql.append(str(stmt))
        name = (params or {}).get("name")
        return SimpleNamespace(scalar=lambda: name if name in self.existing else None)

    def commit(self):
        self.commits += 1


def test_ensure_partitions_creates_only_missing_months_with_kst_bounds():
    existing = {
        f"{t}_status_events_{m}" for t in status_events.MODELS for m in ("202612", "202701")
    }
    db = PartitionDb(existing | {"live_status_events_202702"})
    created = status_events.ensure_partitions(db, date(2026, 12, 18))
    assert created == ["service_area_status_events_202702"]
    # 잠금 대기 상한을 건 뒤 만들고, 파티션마다 커밋해 부모 테이블 잠금을 짧게 잡음
    assert db.sql[-2:] == [
        "SET LOCAL lock_timeout = '5s'",
        "CREATE TABLE service_area_status_events_202702 PARTITION OF service_area_status_events "
        "FOR VALUES FROM ('2027-02-01 00:00+09') TO ('2027-03-01 00:00+09')",
    ]
    assert db.commits == 1


def test_rebuild_sql_only_for_targets_with_events():
    sql = status_events.rebuild_sql("live")
    assert "FROM live_status_events" in sql
    assert "FROM live_chargers" in sql
    with pytest.raises(ValueError):
        status_events.rebuild_sql("city")  # 마포는 스냅샷 로그만 씀


# --- collector 회차 ---


def test_jobs_keep_events_for_live_and_service_area_only():
    keeps = {}
    for area, charger_model, log_model, options in JOBS:
        c = RegionCollector(area, charger_model, log_model, **options)
        keeps[c.target] = c.keeps_events
    assert keeps == {"city": False, "service_area": True, "live": True}


def test_restart_loads_state_from_current_status():
    # 스냅샷 로그를 읽지 않음 - 현재 상태 테이블 말고 다른 것을 물으면 KeyError
    tables = {LiveCurrentStatus: [SimpleNamespace(station_id=A[0], charger_id=A[1], **values("3"))]}
    db = SimpleNamespace(query=lambda entity: Query(tables[entity]))
    c = RegionCollector({"zcode": "11"}, LiveCharger, LiveStatusLog)
    c.load_last_rows(db)
    assert c.state == c.current == {A: values("3")}
    # 새 상태를 받아도 저장하기 전까지 직전 저장 값은 그대로 - 같이 바뀌면 변화를 놓침
    c.apply(item(A, "2", 5), {A})
    assert c.state[A]["stat"] == "2" and c.current[A]["stat"] == "3"


class CollectDb:
    """collect()가 쓰는 만큼만 흉내 - 지난 회차와 현재 상태가 없는 처음 시작"""

    def __init__(self, chargers, fail_commit):
        self.chargers = chargers
        self.fail_commit = fail_commit  # 이 번호의 커밋을 실패시킴
        self.commits = 0
        self.next_id = 1

    def query(self, entity):
        return Query(self.chargers if entity is LiveCharger else [])

    def add(self, obj):
        if isinstance(obj, CollectionRun):
            obj.id = self.next_id
            self.next_id += 1

    def commit(self):
        self.commits += 1
        if self.commits == self.fail_commit:
            raise RuntimeError("커밋 실패 흉내")

    def rollback(self):
        pass

    def close(self):
        pass


def item(key, stat, minute):
    return {
        "statId": key[0],
        "chgerId": key[1],
        "stat": stat,
        "statUpdDt": f"2026121810{minute:02d}00",
    }


def test_collect_rewrites_changes_of_rolled_back_run(monkeypatch):
    chargers = [SimpleNamespace(station_id=s, charger_id=c, charger_type="04") for s, c in (A, B)]
    # 회차마다 커밋 2번(회차 시작, 저장) - 2회차의 저장 커밋(4번째)을 실패시킴
    db = CollectDb(chargers, fail_commit=4)
    saved, status = [], []
    monkeypatch.setattr(scheduler, "SessionLocal", lambda: db)
    monkeypatch.setattr(
        scheduler, "get_charger_info", lambda **kw: [item(A, "2", 0), item(B, "2", 0)]
    )
    monkeypatch.setattr(scheduler, "get_charger_status", lambda **kw: list(status))
    monkeypatch.setattr(
        status_events,
        "save",
        lambda db, target, changed, removed, *args: saved.append((sorted(changed), removed)),
    )
    monkeypatch.setattr(scheduler, "notify_failed_run", lambda *args: None)
    monkeypatch.setattr(scheduler.admin_service, "warm_open_hours", lambda *args: None)

    c = RegionCollector({"zcode": "11"}, LiveCharger, LiveStatusLog)
    c.collect()  # 1회차 - Info로 처음 안 두 충전기를 모두 남김
    status[:] = [item(A, "3", 5)]
    c.collect()  # 2회차 - A 변화를 남기다 커밋 실패로 롤백
    status[:] = []
    c.collect()  # 3회차 - 응답에 변화가 없어도 롤백된 A 변화를 다시 남김
    assert saved == [([A, B], []), ([A], []), ([A], [])]
    assert c.current[A]["stat"] == "3"
