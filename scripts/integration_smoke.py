from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto('http://127.0.0.1:5173/#/acceso', wait_until='domcontentloaded')
    page.get_by_label('Correo electrónico').fill('admin@comanda.local')
    page.get_by_label('Contraseña').fill('Local-Verification-2026-11-12!')
    page.get_by_role('button', name='Iniciar sesión').click()
    page.wait_for_url('**/#/')
    assert page.get_by_text('Vista rápida').is_visible()
    assert page.get_by_role('link', name='Catálogo').is_visible()
    page.get_by_role('link', name='Administración').click()
    page.wait_for_url('**/#/administracion')
    assert page.get_by_text('Usuarios y permisos').is_visible()
    page.get_by_role('button', name='Salir').click()
    page.wait_for_url('**/#/acceso')
    browser.close()
