import json
from app import app


def run_tests():
    client = app.test_client()

    # 1. Dedicated /ai-assistant page
    r1 = client.get('/ai-assistant')
    assert r1.status_code == 200, f'/ai-assistant status {r1.status_code}'
    html1 = r1.get_data(as_text=True)
    assert 'Your AI Financial Research Assistant' in html1
    assert 'indexedDBService.js' in html1
    assert 'conversationStorageService.js' in html1
    assert 'aiAssistantService.js' in html1
    assert 'aiAssistantApp.js' in html1
    print('PASS: GET /ai-assistant')

    # 2. Dashboard has link to /ai-assistant and NO floating ariaChat
    r2 = client.get('/dashboard')
    assert r2.status_code == 200
    html2 = r2.get_data(as_text=True)
    assert '/ai-assistant' in html2
    assert 'id="ariaChat"' not in html2
    print('PASS: GET /dashboard (link present, floating widget removed)')

    # 3. Validation on /api/ai/assistant/chat
    r3 = client.post('/api/ai/assistant/chat', json={'message': '   '})
    assert r3.status_code == 400
    print('PASS: Empty message rejected with 400')

    # 4. SIP calculation via /api/ai/assistant/chat
    r4 = client.post('/api/ai/assistant/chat', json={
        'message': 'Calculate SIP returns for ₹10000 per month for 10 years at 12%',
        'history': []
    })
    assert r4.status_code == 200
    d4 = r4.get_json()
    assert d4['success'] is True
    assert '1,200,000' in d4['response'], f"Unexpected SIP output: {d4['response']}"
    print('PASS: SIP calculation verified')

    # 5. Overnight fund lookup via /api/ai/assistant/chat
    r5 = client.post('/api/ai/assistant/chat', json={
        'message': 'Which overnight mutual fund is best currently?',
        'history': []
    })
    assert r5.status_code == 200
    d5 = r5.get_json()
    assert d5['success'] is True and 'Overnight' in d5['response']
    print('PASS: Overnight fund lookup verified')

    # 6. Streaming endpoint /api/ai/assistant/stream
    r6 = client.post('/api/ai/assistant/stream', json={
        'message': 'Explain mutual fund risk briefly.',
        'history': []
    })
    assert r6.status_code == 200
    assert 'text/event-stream' in r6.content_type
    stream_body = r6.get_data(as_text=True)
    assert 'data: ' in stream_body and '"type": "done"' in stream_body
    import os
    if os.getenv('COHERE_API_KEY', '').strip():
        assert '"type": "token"' in stream_body, 'Expected live Cohere token events'
        assert '"provider": "cohere"' in stream_body
        print('PASS: Live Cohere token-by-token SSE streaming verified')
    else:
        print('PASS: SSE streaming endpoint verified (fallback)')

    # 7. Existing /api/ai/chat still works
    r7 = client.post('/api/ai/chat', json={'message': 'SIP', 'history': []})
    assert r7.status_code == 200 and r7.get_json()['success'] is True
    print('PASS: Existing /api/ai/chat preserved')

    # 8. Existing / route still works
    r8 = client.get('/')
    assert r8.status_code == 200
    print('PASS: Existing / route preserved')


if __name__ == '__main__':
    run_tests()
