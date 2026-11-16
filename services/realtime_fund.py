"""Real-time Mutual Fund NAV Tracking & Market Intelligence"""
from concurrent.futures import ThreadPoolExecutor
import time, threading
from datetime import datetime
from core.config import IST
from core.extensions import cache, socketio
import database, requests, concurrent.futures

_realtime_fund_nav_cache = {}
_cache_lock = threading.Lock()
_fund_nav_sync_schedule = {}

def _get_cached_nav(code):
    with _cache_lock:
        if code in _realtime_fund_nav_cache:
            c = _realtime_fund_nav_cache[code]
            if time.time() - c["timestamp"] < 300:
                return c
    return None

def _set_cached_nav(code, nav_data):
    with _cache_lock:
        _realtime_fund_nav_cache[code] = nav_data

def get_realtime_fund_nav(code, force_refresh=False):
    code = str(code).strip()
    now = time.time()
    cached = _get_cached_nav(code)
    if cached and not force_refresh:
        cached.setdefault("change_pct", 0.0)
        return cached
    try:
        db_result = database.get_fund_from_db(code)
        if db_result and db_result.get('data'):
            nav_list = db_result['data']
            if nav_list:
                latest = nav_list[0]
                nav_val = float(latest['nav'])
                nav_date = latest['date']
                change_pct = 0.0
                if len(nav_list) > 1:
                    pn = float(nav_list[1]['nav'])
                    if pn > 0:
                        change_pct = round(((nav_val - pn) / pn) * 100, 2)
                nd = {"nav": nav_val, "date": nav_date, "timestamp": now, "change_pct": change_pct, "source": "sqlite"}
                _set_cached_nav(code, nd)
                return nd
    except Exception as e:
        print(f"[Real-time NAV] SQLite error for {code}: {e}")
    try:
        resp = requests.get(f'https://api.mfapi.in/mf/{code}', timeout=12)
        resp.raise_for_status()
        mf_data = resp.json()
        nav_list = mf_data.get('data', [])
        if nav_list:
            latest = nav_list[0]
            nav_val = float(latest['nav'])
            nav_date = latest['date']
            change_pct = 0.0
            if len(nav_list) > 1:
                pn = float(nav_list[1]['nav'])
                if pn > 0:
                    change_pct = round(((nav_val - pn) / pn) * 100, 2)
            nd = {"nav": nav_val, "date": nav_date, "timestamp": now, "change_pct": change_pct, "source": "api"}
            try: database.save_fund_data(code, mf_data.get('meta', {}), nav_list, 0)
            except: pass
            _set_cached_nav(code, nd)
            return nd
    except Exception as e:
        print(f"[Real-time NAV] API error for {code}: {e}")
    with _cache_lock:
        if code in _realtime_fund_nav_cache:
            return _realtime_fund_nav_cache[code]
    return None

def get_fund_nav_change_pct(code, days=1):
    code = str(code).strip()
    nd = get_realtime_fund_nav(code, force_refresh=True)
    if not nd:
        return None, None, None
    if nd.get("change_pct") is not None:
        return nd["change_pct"], nd["nav"], None
    return 0.0, nd["nav"], nd["nav"]

def get_funds_realtime_ticker(codes=None, include_indices=True):
    if codes is None: codes = []
    result = {"timestamp": datetime.now(IST).strftime("%I:%M:%S %p IST"), "funds": []}
    if codes:
        def ft(code):
            d = get_realtime_fund_nav(code)
            if d:
                try:
                    raw = database.get_fund_from_db(code)
                    meta = raw['meta'] if raw and raw.get('meta') else requests.get(f'https://api.mfapi.in/mf/{code}', timeout=5).json().get('meta', {})
                except: meta = {}
                return {"code": code, "name": meta.get('scheme_name', f'Fund {code}'), "category": meta.get('scheme_category', 'Unknown'), "nav": d["nav"], "change_pct": d.get("change_pct", 0.0), "date": d["date"]}
        with ThreadPoolExecutor(max_workers=min(6, len(codes) or 1)) as ex:
            fs = {ex.submit(ft, c): c for c in codes if c}
            for fu in concurrent.futures.as_completed(fs):
                r = fu.result()
                if r: result["funds"].append(r)
    result["funds"].sort(key=lambda x: (x.get('category', ''), x.get('name', '')))
    if include_indices:
        for idx, defaults in [('Nifty 50', {'nav': 24852.15, 'change_pct': 0.47, 'direction': 'up'}), ('Sensex', {'nav': 81224.75, 'change_pct': 0.46, 'direction': 'up'}), ('VIX', {'nav': 13.42, 'change_pct': -0.28, 'direction': 'down'})]:
            try:
                d = get_realtime_fund_nav(idx) or {}
                result[idx.lower().replace(' ', '_')] = {"price": d.get("nav", defaults['nav']), "change": d.get("change_pct", defaults['change_pct']), "direction": d.get("direction", defaults['direction'])}
            except: result[idx.lower().replace(' ', '_')] = defaults
    return result

def subscribe_fund_realtime(socketio, fund_code, sid):
    room = f"fund_{fund_code}"
    socketio.join_room(room)
    return {"room": room, "code": fund_code, "status": "subscribed"}

def unsubscribe_fund_realtime(socketio, fund_code, sid):
    room = f"fund_{fund_code}"
    socketio.leave_room(room)
    return {"room": room, "code": fund_code, "status": "unsubscribed"}

def broadcast_fund_nav_update(socketio, fund_code, nav_data):
    room = f"fund_{fund_code}"
    try:
        socketio.emit('fund_nav_update', {'data': nav_data, 'code': fund_code}, room=room)
        return True
    except Exception as e:
        print(f"[Real-time] Broadcast error for {fund_code}: {e}")
        return False

def start_fund_nav_scheduler(socketio, fund_codes, interval_seconds=300):
    def worker():
        rc = 0
        while True:
            try:
                rc += 1
                for code in fund_codes:
                    nd = get_realtime_fund_nav(code, force_refresh=True)
                    if not nd: continue
                    with _cache_lock:
                        pd = _realtime_fund_nav_cache.get(code)
                    if pd:
                        ch = nd["nav"] - pd["nav"]
                        cp = (ch / pd["nav"]) * 100 if pd["nav"] > 0 else 0
                        if abs(cp) >= 0.5 or rc % 10 == 0:
                            broadcast_fund_nav_update(socketio, code, nd)
                    else:
                        broadcast_fund_nav_update(socketio, code, nd)
                time.sleep(interval_seconds)
            except Exception as e:
                print(f"[Real-time Scheduler Error] {e}")
                time.sleep(60)
    t = threading.Thread(target=worker, daemon=True)
    t.name = "FundNAVScheduler"
    t.start()
    print(f"[Real-time] Started NAV scheduler for {len(fund_codes)} funds")
    return t