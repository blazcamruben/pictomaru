"""Dictado por voz con el modelo REAL (Whisper) en la integración continua.

Chrome usa como micrófono un audio con una frase en castellano (generada con eSpeak NG). La prueba activa el dictado
desde una observación del seguimiento (se descarga el modelo una vez), dicta, comprueba el texto y repite SIN
conexión a internet. Uso: python3 tests/net/dictation_real.py --chrome /ruta/chrome --wav /ruta/frase.wav
"""
import asyncio, os, sys, time, argparse, threading, functools, http.server, socketserver, tempfile
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser(); ap.add_argument('--chrome', default='/usr/bin/google-chrome'); ap.add_argument('--wav', required=True); args = ap.parse_args()

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.join(ROOT, 'www')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_address[1]}/index.html'

async def main():
    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(tempfile.mkdtemp(prefix='pm-dict-'), executable_path=args.chrome, viewport={'width': 1100, 'height': 900},
            args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', f'--use-file-for-fake-audio-capture={args.wav}'])
        await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}; window.speechSynthesis&&(speechSynthesis.speak=()=>{});")
        await ctx.route('https://api.github.com/**', lambda r: r.fulfill(status=404, headers={'Access-Control-Allow-Origin': '*'}, body='{}'))
        page = ctx.pages[0] if ctx.pages else await ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        page.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
        page.on('crash', lambda: errs.append('pageerror: la página se ha cerrado'))
        page.on('response', lambda r: errs.append(f'{r.status}: {r.url[:160]}') if r.status >= 400 else None)
        page.on('requestfailed', lambda r: errs.append('petición fallida: ' + r.url[:160]))

        async def open_obs():
            await page.goto(URL); await page.wait_for_selector('#main[data-screen]')
            if await page.get_by_role('button', name='Saltar asistente').count(): await page.get_by_role('button', name='Saltar asistente').click(); await page.wait_for_timeout(500)
            await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))")
            await page.evaluate("location.hash='#/panel'"); await page.wait_for_timeout(800)
            await page.get_by_role('tab', name='📝 Observaciones').click(); await page.wait_for_timeout(400)

        async def dictate(label):
            ta = page.get_by_label('Nueva observación'); await ta.fill('')
            mic = page.get_by_role('button', name='Dictar por voz').first
            await mic.click(); await page.wait_for_timeout(6000)   # «habla» la frase (el audio se repite)
            t = time.time(); await mic.click()
            for _ in range(300):
                await page.wait_for_timeout(1000)
                if (await mic.inner_text()).startswith('🎙️'): break
            val = await ta.input_value()
            print(f'Dictado ({label}, {time.time() - t:.0f} s): «{val}»')
            return val

        await open_obs()
        mic = page.get_by_role('button', name='Dictar por voz').first
        await mic.click(); await page.locator('dialog').get_by_role('button', name='Descargar').click()
        t0 = time.time()
        for _ in range(600):
            await page.wait_for_timeout(1000)
            txt = await mic.inner_text()
            if txt.startswith('🎙️'): break
        meta = await page.evaluate("import('./js/core/store.js').then(({store})=>store.meta.dictation)")
        print(f'Descarga del dictado: {time.time() - t0:.0f} s · {meta}')
        if not meta or not meta.get('ok'):
            print('Aviso en pantalla:', ' | '.join(await page.locator('.toast').all_inner_texts())); print('\n'.join(errs[-25:])); sys.exit('FALLO: no se preparó el dictado')
        text = await dictate('con internet')
        low = text.lower()
        if not any(w in low for w in ('comido', 'comedor', 'bien')): print('\n'.join(errs[-20:])); sys.exit('FALLO: el texto no se parece a la frase dicha')
        # Sin conexión a internet
        hits = []
        async def cut(route): hits.append(route.request.url); await route.abort()
        await ctx.route(lambda u: not u.startswith('http://localhost'), cut)
        await open_obs()
        text2 = await dictate('SIN conexión')
        if not any(w in text2.lower() for w in ('comido', 'comedor', 'bien')): print('\n'.join(errs[-20:])); sys.exit('FALLO: sin conexión no dictó')
        print('Peticiones a internet cortadas:', len(hits), [h for h in hits if 'hf.co' in h or 'huggingface' in h][:3])
        bad = [e for e in errs if 'Content Security Policy' in e or 'pageerror' in e]
        if bad: print('\n'.join(bad)); sys.exit('FALLO: errores de seguridad o de JavaScript')
        print('OK dictado por voz real en la tablet, también sin conexión')
        await ctx.close()

asyncio.run(main())
