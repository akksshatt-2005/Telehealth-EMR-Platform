"""Run with Python Playwright and the doctor portal dev server at 127.0.0.1:4000."""
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(is_mobile=True, has_touch=True, viewport={"width": 360, "height": 740})
    page.add_init_script("""
        localStorage.doc_token = 'test';
        localStorage.doc_user = JSON.stringify({role:'RECEPTIONIST', name:'Test Staff'});
        window.WebSocket = class extends WebSocket {
          constructor() { super('ws://127.0.0.1:4019/disabled') }
        }
    """)
    requests = []

    def respond(route):
        if route.request.url.startswith('http://127.0.0.1:4000/'):
            return route.continue_()
        if not route.request.url.startswith('http://localhost:5000/'):
            return route.abort()
        status = 200
        data = dict(success=True, queue=[], appointments=[], medicines=[], prescriptions=[])
        if route.request.url.endswith('/opd/checkin') and route.request.method == 'POST':
            requests.append(code)
            status = code
            data = dict(success=status == 201, item=dict(id='synthetic', token_number=12, status='WAITING'))
        route.fulfill(status=status, json=data, headers={
            'access-control-allow-origin': '*', 'access-control-allow-headers': '*'
        })

    page.route('**/*', respond)
    page.goto('http://127.0.0.1:4000/')
    submit = page.locator('button[type=submit]').first
    expect(submit).to_be_visible()
    for width in [320, 360, 390, 412, 768, 1280]:
        page.set_viewport_size({"width": width, "height": 740})
        assert page.evaluate('document.documentElement.scrollWidth') <= width, width
        submit.tap(trial=True, timeout=3000)
    page.set_viewport_size({"width": 360, "height": 740})
    name = page.get_by_placeholder('e.g. Ramesh Kumar')
    age = page.get_by_placeholder('e.g. 45', exact=True)
    for code, text in [(503, 'Confirmed 0'), (201, 'Confirmed in queue: #12'), (401, 'Session expired')]:
        if code != 201:
            name.fill('Synthetic Test')
            age.fill('34')
        submit.tap()
        expect(page.locator('.desk-feedback').get_by_text(text)).to_be_in_viewport()
        expect(name).to_have_value('' if code == 201 else 'Synthetic Test')
    assert requests == [503, 201, 401]
    expect(submit).to_be_disabled()
    browser.close()
