from playwright.sync_api import sync_playwright


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(headless=True)
    page = browser.new_page()
    errors = []
    page.on('console', lambda message: errors.append(f'console:{message.type}:{message.text}') if message.type == 'error' else None)
    page.on('pageerror', lambda error: errors.append(f'pageerror:{error}'))
    page.goto('http://127.0.0.1:5173/#/login', wait_until='networkidle')
    print('title=', page.title())
    print('access=', page.get_by_text('Acceso de personal').count())
    print('password_inputs=', page.locator('input[type="password"]').count())
    page.screenshot(path='artifacts/react-login.png', full_page=True)
    print('console_errors=', errors)
    browser.close()
