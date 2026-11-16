import os
from datetime import datetime, timedelta
from flask import Blueprint, jsonify, request
from core.config import IST
from services.market_data import (
    AMFI_SYNC_STATE,
    sync_amfi_nav_data,
    get_real_market_mood,
    get_real_market_ticker,
    get_live_news_feed,
    _news_cache,
)
from services.realtime_fund import (
    get_realtime_fund_nav,
    get_fund_nav_change_pct,
    get_funds_realtime_ticker,
    subscribe_fund_realtime,
    unsubscribe_fund_realtime,
    broadcast_fund_nav_update,
    start_fund_nav_scheduler,
)

market_bp = Blueprint('market', __name__)

@market_bp.route('/api/sync/status', methods=['GET'])
def get_sync_status():
    global AMFI_SYNC_STATE
    enabled = os.getenv("ENABLE_BACKGROUND_SYNC", "false").strip().lower() in ("true", "1", "yes")
    AMFI_SYNC_STATE["enabled"] = enabled
    
    if not AMFI_SYNC_STATE["next_sync"]:
        sync_hour = int(os.getenv("AMFI_SYNC_HOUR_IST", "21"))
        sync_minute = int(os.getenv("AMFI_SYNC_MINUTE_IST", "0"))
        now_ist = datetime.now(IST)
        target_ist = now_ist.replace(hour=sync_hour, minute=sync_minute, second=0, microsecond=0)
        if now_ist >= target_ist:
            target_ist += timedelta(days=1)
        AMFI_SYNC_STATE["next_sync"] = target_ist.strftime("%d-%m-%Y %I:%M:%S %p IST")
        
    return jsonify({
        "success": True,
        "sync_state": AMFI_SYNC_STATE,
        "schedule": "Daily at 9:00 PM IST (21:00 IST)"
    })

@market_bp.route('/api/sync/trigger', methods=['POST'])
def trigger_manual_sync():
    result = sync_amfi_nav_data(manual=True)
    return jsonify(result)

@market_bp.route('/api/market-mood')
def get_market_mood_route():
    try:
        return jsonify(get_real_market_mood())
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@market_bp.route('/api/market-ticker')
def get_market_ticker_route():
    try:
        return jsonify(get_real_market_ticker())
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@market_bp.route('/api/news')
def get_news_route():
    try:
        import importlib
        import services.market_data as smd
        importlib.reload(smd)
        if hasattr(smd, '_news_cache') and isinstance(smd._news_cache, dict):
            smd._news_cache.get("data", {}).clear()
            smd._news_cache.get("timestamp", {}).clear()
        cat = request.args.get('category', 'all').lower().strip()
        mode = request.args.get('mode', 'financial').lower().strip()
        city = request.args.get('city', 'all').lower().strip()
        query = request.args.get('q', '').strip() or None
        lang = request.args.get('lang', 'en').lower().strip()
        data = smd.get_live_news_feed(category=cat, custom_query=query, mode=mode, city=city, lang=lang)
        return jsonify(data)
    except Exception as e:
        return jsonify({"status": "error", "error": str(e), "articles": []}), 500

@market_bp.route('/api/stream/stats')
def get_stream_stats():
    try:
        from services.websocket_streamer import CONNECTED_CLIENTS, _last_broadcast_ticker
        return jsonify({
            "status": "online",
            "protocol": "WebSocket / Socket.IO",
            "active_connected_clients": len(CONNECTED_CLIENTS),
            "broadcaster": "Active (Daemon Thread)",
            "last_broadcast": (_last_broadcast_ticker or {}).get("payload", {}).get("timestamp", "Pending")
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@market_bp.route('/api/live-stream/catalog')
def get_live_stream_catalog_route():
    try:
        from services.market_data import get_live_stream_catalog
        return jsonify(get_live_stream_catalog())
    except Exception as e:
        return jsonify({"status": "error", "error": str(e), "channels": {}}), 500

@market_bp.route('/api/live-stream/resolve')
def resolve_live_stream_route():
    try:
        channel = request.args.get('channel', 'aajtak').strip().lower()
        from services.market_data import resolve_channel_live_stream
        return jsonify(resolve_channel_live_stream(channel))
    except Exception as e:
        return jsonify({"status": "error", "error": str(e)}), 500

@market_bp.route('/api/youtube/search')
def youtube_search_route():
    try:
        q = request.args.get('q', '').strip()
        from services.market_data import search_youtube_videos
        return jsonify(search_youtube_videos(q))
    except Exception as e:
        return jsonify({"status": "error", "error": str(e), "results": []}), 500

# ==============================================================================
# REAL-TIME FUND INTELLIGENCE ROUTES
# ==============================================================================

@market_bp.route('/api/fund/nav-realtime/<code>', methods=['GET'])
def fund_nav_realtime(code):
    """Get real-time NAV for a specific fund."""
    try:
        nav_data = get_realtime_fund_nav(code)
        if nav_data:
            return jsonify({
                "success": True,
                "code": code,
                "nav": nav_data["nav"],
                "date": nav_data["date"],
                "change_pct": nav_data.get("change_pct", 0.0),
                "source": nav_data.get("source", "api")
            })
        return jsonify({"success": False, "error": "No fund data available"}), 404
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@market_bp.route('/api/funds/ticker', methods=['GET'])
def funds_realtime_ticker():
    """Get real-time ticker for multiple funds."""
    codes = request.args.get('codes', '').split(',')
    codes = [c.strip() for c in codes if c.strip()]
    
    if not codes:
        return jsonify({"success": False, "error": "No fund codes provided"}), 400
    
    try:
        ticker_data = get_funds_realtime_ticker(codes=codes, include_indices=True)
        return jsonify({
            "success": True,
            "timestamp": ticker_data["timestamp"],
            "nifty": ticker_data.get("nifty"),
            "sensex": ticker_data.get("sensex"),
            "vix": ticker_data.get("vix"),
            "funds": ticker_data.get("funds", [])
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@market_bp.route('/api/fund/nav-change/<code>', methods=['GET'])
def fund_nav_change(code):
    """Get NAV change percentage for a fund over specified days."""
    days = request.args.get('days', 1, type=int)
    
    try:
        change_pct, latest_nav, prev_nav = get_fund_nav_change_pct(code, days=days)
        return jsonify({
            "success": True,
            "code": code,
            "days": days,
            "change_pct": change_pct,
            "latest_nav": latest_nav,
            "prev_nav": prev_nav
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@market_bp.route('/api/funds/subscribe', methods=['POST'])
def funds_subscribe():
    """Subscribe to real-time updates for funds."""
    data = request.get_json() or {}
    codes = data.get('codes', [])
    sid = data.get('sid', '')
    
    if not codes:
        return jsonify({"success": False, "error": "No fund codes provided"}), 400
    
    try:
        results = []
        for code in codes:
            result = subscribe_fund_realtime(socketio=None, fund_code=code, sid=sid or None)
            results.append(result)
        return jsonify({
            "success": True,
            "subscriptions": results
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@market_bp.route('/api/funds/scheduler/start', methods=['POST'])
def start_fund_scheduler():
    """Start the fund NAV background scheduler."""
    import socketio as socketio_module
    from flask import request
    
    data = request.get_json() or {}
    fund_codes = data.get('codes', [])
    interval = data.get('interval', 300)  # seconds
    
    if not fund_codes:
        return jsonify({"success": False, "error": "No fund codes provided"}), 400
    
    try:
        # Note: In production, get socketio from extensions
        from core.extensions import socketio as app_socketio
        start_fund_nav_scheduler(app_socketio, fund_codes, interval_seconds=interval)
        return jsonify({
            "success": True,
            "message": f"Fund NAV scheduler started for {len(fund_codes)} codes",
            "interval_seconds": interval
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500