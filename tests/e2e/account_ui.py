#!/usr/bin/env python3
"""La pantalla de cuenta, sin servidor: se puede seguir sin cuenta y no acepta la clave de servicio."""
import argparse, asyncio, functools, http.server, os, socketserver, threading
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'src'))

def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

async def main(chrome):
    httpd = serve()
    base = f'http://127.0.0.1:{httpd.server_address[1]}/index.html'
    secret = 'eyJhbGciOiJIUzI1NiJ9.' + __import__('base64').urlsafe_b64encode(b'{"role":"service_role"}').decode().rstrip('=') + '.x'
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=chrome, args=['--no-sandbox'])
        page = await browser.new_page(viewport={'width': 1280, 'height': 800}, locale='es-ES')
        # Esta rama puede ir por detrás de la publicada. Un 404 cuenta como «repositorio privado»
        # y guarda ajustes, lo que vuelve a pintar la pantalla de antes. Abortar deja la comprobación en «sin conexión».
        async def sin_github(route):
            await route.abort()
        await page.route('https://api.github.com/**', sin_github)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto(base)
        await page.wait_for_selector('#main[data-screen]')
        skip = page.get_by_role('button', name='Saltar asistente')
        try:
            await skip.wait_for(state='visible', timeout=4000)
            await skip.click()
        except Exception:
            pass
        await page.evaluate("""async () => {
          const { auth } = await import('./js/core/auth.js');
          auth.enterWithoutPin();
        }""")
        await page.evaluate("location.hash='#/account'")
        await page.wait_for_function("() => document.querySelector('#main')?.dataset.screen === 'account'")
        titulo = (await page.locator('#main h1').inner_text()).strip()
        assert titulo == 'Cuenta', titulo
        await page.get_by_role('button', name='Guardar servidor').click()
        alert = page.locator('[role=alert]')
        await alert.filter(has_text='clave anónima').wait_for()
        await page.get_by_label('Dirección (https://….supabase.co)').fill('https://ejemplo.supabase.co')
        await page.get_by_label('Clave anónima').fill(secret)
        await page.get_by_role('button', name='Guardar servidor').click()
        await alert.filter(has_text='clave es de servicio').wait_for()
        cuerpo = await page.locator('#main').inner_text()
        assert 'Segundo factor' not in cuerpo
        assert 'código de 6 cifras' not in cuerpo.lower()
        await page.get_by_role('button', name='Seguir sin cuenta').click()
        await page.wait_for_function("() => location.hash === '#/home' || location.hash === '#/' || document.querySelector('#main')?.dataset.screen === 'home'")
        await page.evaluate("location.hash='#/account'")
        await page.wait_for_function("() => document.querySelector('#main')?.dataset.screen === 'account'")
        await page.get_by_role('button', name='Seguir sin cuenta').click()
        await page.wait_for_function("() => document.querySelector('#main')?.dataset.screen === 'home'")
        assert not errors, errors
        await browser.close()
    httpd.shutdown()
    print('Pantalla de cuenta: correcta')

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--chrome', required=True)
    args = ap.parse_args()
    asyncio.run(main(args.chrome))
