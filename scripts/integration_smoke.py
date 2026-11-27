import os

from playwright.sync_api import sync_playwright

password = os.environ.get('COMANDA_TEST_PASSWORD')
if not password:
    raise RuntimeError('Define COMANDA_TEST_PASSWORD sólo para ejecutar la prueba integrada local.')

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto('http://127.0.0.1:5173/#/login', wait_until='domcontentloaded')
    page.get_by_label('Correo electrónico').fill('admin@comanda.local')
    page.get_by_label('Contraseña').fill(password)
    page.get_by_role('button', name='Iniciar sesión').click()
    page.wait_for_url('**/#/dashboard')
    page.get_by_text('Vista rápida').wait_for(state='visible')
    assert page.get_by_text('Vista rápida').is_visible()
    assert page.get_by_role('link', name='Catálogo').is_visible()
    page.get_by_role('link', name='Administración').click()
    page.wait_for_url('**/#/administracion')
    page.get_by_text('Usuarios y permisos').wait_for(state='visible')
    assert page.get_by_text('Usuarios y permisos').is_visible()
    page.get_by_role('button', name='Cerrar sesión').click()
    page.wait_for_url('**/#/login')
    browser.close()
