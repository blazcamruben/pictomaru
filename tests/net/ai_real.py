"""Prueba de la IA con el modelo REAL (se ejecuta en la integración continua, que tiene internet).

Abre la app en Chrome como profesorado, descarga el modelo «Ligera» (Qwen3 0,6B) desde Hugging Face con el motor
wllama incluido en la app, genera una historia social y la guarda; después repite SIN conexión para comprobar que el
modelo queda en la tablet. Imprime el texto generado y los tiempos. Falla si algo no funciona.
Uso: python3 tests/net/ai_real.py --chrome /ruta/chrome
"""
import asyncio, json, os, sys, time, argparse, threading, functools, http.server, socketserver, urllib.request
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser(); ap.add_argument('--chrome', default='/usr/bin/google-chrome'); args = ap.parse_args()

# 1) Los archivos de los dos modelos existen en Hugging Face
for repo in ('ggml-org/Qwen3-0.6B-GGUF', 'ggml-org/Qwen3-1.7B-GGUF'):
    files = json.load(urllib.request.urlopen(f'https://huggingface.co/api/models/{repo}/tree/main', timeout=30))
    ggufs = [(f['path'], round(f.get('size', 0) / 1e6)) for f in files if f['path'].endswith('.gguf')]
    print(repo, '→', ggufs)
    if not any('Q4_K_M' in p or 'Q8_0' in p for p, _ in ggufs): sys.exit(f'FALLO: {repo} no tiene Q4_K_M ni Q8_0')

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.join(ROOT, 'www')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_address[1]}/index.html'

async def wait_ready(page, errs, secs):
    t0 = time.time()
    while time.time() - t0 < secs:
        try:
            if await page.locator('text=✅ Listo').count(): return True
            btn = page.locator('section[aria-label="Estado de la IA"] button').last
            toast = ' | '.join(await page.locator('.toast').all_inner_texts())
            print(f'  {time.time() - t0:.0f} s:', (await btn.inner_text(timeout=3000)) if await btn.count() else '(sin botón)', ('· aviso: ' + toast) if toast.strip() else '', flush=True)
        except Exception as e: print('  (estado no disponible)', str(e)[:120], flush=True)
        await page.wait_for_timeout(30000)
    print('\n'.join(errs[-25:]))
    try: await page.screenshot(path='tests/e2e/resultados/ia-real-fallo.png')
    except Exception: pass
    return False

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=args.chrome, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1100, 'height': 900})
        await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}; window.speechSynthesis&&(speechSynthesis.speak=()=>{});")
        page = await ctx.new_page(); errs = []
        page.on('crash', lambda: errs.append('pageerror: LA PÁGINA SE HA CERRADO (memoria)'))
        page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        page.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'Failed to load resource' not in m.text else None)
        await page.goto(URL); await page.wait_for_selector('#main[data-screen]')
        if await page.get_by_role('button', name='Saltar asistente').count(): await page.get_by_role('button', name='Saltar asistente').click(); await page.wait_for_timeout(500)
        await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))")
        await page.evaluate("location.hash='#/assistant'"); await page.wait_for_selector('section[aria-label="Estado de la IA"]')
        await page.wait_for_timeout(800)
        print('Estado:', (await page.locator('section[aria-label="Estado de la IA"]').inner_text())[:200].replace('\n', ' | '))
        await page.get_by_label('Modelo', exact=True).select_option('ligera')
        t0 = time.time(); await page.get_by_role('button', name='⬇️ Descargar el modelo').click()
        if not await wait_ready(page, errs, 12 * 60): sys.exit('FALLO: el modelo no se descargó')
        meta = await page.evaluate("import('./js/core/store.js').then(({store})=>store.meta.ai)")
        print(f'Descarga y carga: {time.time() - t0:.0f} s · {meta}')

        async def story(label):
            S = page.locator('section[aria-label="Historia social"]')
            await S.locator('textarea').first.fill('ir al dentista')
            t = time.time(); await S.get_by_role('button', name='✨ Generar').click()
            await S.locator('p.muted', has_text='Listo en').wait_for(timeout=8 * 60000)
            out = await S.locator('textarea.ai-out').input_value()
            print(f'--- Historia generada ({label}, {time.time() - t:.0f} s):\n{out}\n---')
            return S, out
        S, out = await story('con internet')
        n = await page.evaluate("t => import('./js/core/ai.js').then(m => m.lines(t).length)", out)
        if n < 3: sys.exit(f'FALLO: la historia tiene {n} frases (menos de 3)')
        if '<think>' in out: sys.exit('FALLO: se ve el razonamiento del modelo')
        await S.get_by_role('button', name='💾 Guardar como historia social').click(); await page.wait_for_timeout(800)
        saved = await page.evaluate("import('./js/core/store.js').then(({store})=>{const s=store.data.stories.at(-1);return [s.title,s.steps.length,s.steps.filter(x=>x.kw||x.emoji||x.img).length]})")
        print('Guardada como historia:', saved)
        # 2) Sin conexión a internet (en la tablet la app ya está instalada; aquí se corta todo lo que no sea la propia app)
        hits = []
        async def cut(route): hits.append(route.request.url); await route.abort()
        await ctx.route(lambda u: not u.startswith('http://localhost'), cut)
        await page.reload(); await page.wait_for_selector('#main[data-screen]')
        await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))")
        await page.evaluate("location.hash='#/assistant'"); await page.wait_for_selector('section[aria-label="Historia social"]', timeout=20000)
        _, out2 = await story('SIN conexión')
        print('Peticiones a internet cortadas:', len(hits), [h for h in hits if 'hf.co' in h or 'huggingface' in h][:3])
        bad = [e for e in errs if 'Content Security Policy' in e or 'pageerror' in e]
        if bad: print('\n'.join(bad)); sys.exit('FALLO: errores de seguridad o de JavaScript')
        n2 = await page.evaluate("t => import('./js/core/ai.js').then(m => m.lines(t).length)", out2)
        if n2 < 3: sys.exit('FALLO: sin conexión no generó la historia')
        # Otras herramientas con el modelo real: rutina y objetivo
        R = page.locator('section[aria-label="Rutina paso a paso"]')
        await R.locator('textarea').first.fill('ponerse el abrigo'); t = time.time(); await R.get_by_role('button', name='✨ Generar').click()
        await R.locator('p.muted', has_text='Listo en').wait_for(timeout=8 * 60000)
        print(f'--- Rutina ({time.time() - t:.0f} s):\n' + await R.locator('textarea.ai-out').input_value() + '\n---')
        G = page.locator('section[aria-label="Objetivo de aprendizaje"]')
        await G.locator('textarea').first.fill('que pida ayuda cuando no puede abrir algo'); t = time.time(); await G.get_by_role('button', name='✨ Generar').click()
        await G.locator('p.muted', has_text='Listo en').wait_for(timeout=8 * 60000)
        gout = await G.locator('textarea.ai-out').input_value()
        print(f'--- Objetivo ({time.time() - t:.0f} s):\n{gout}\n---')
        if 'objetivo' not in gout.lower(): sys.exit('FALLO: el objetivo no tiene la línea «Objetivo:»')
        print('OK IA real en la tablet: descarga, generación, guardado y funcionamiento sin conexión')
        await b.close()
        await normal(p)

# Modelo «Normal» (1,7B): se informa de si descarga y genera en este equipo (no hace fallar la prueba).
async def normal(p):
    b = await p.chromium.launch(executable_path=args.chrome, args=['--no-sandbox'])
    ctx = await b.new_context(viewport={'width': 1100, 'height': 900})
    await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}")
    page = await ctx.new_page(); errs = []
    page.on('crash', lambda: errs.append('LA PÁGINA SE HA CERRADO (memoria)'))
    page.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    page.on('requestfailed', lambda r: errs.append('petición fallida: ' + r.url[:120]))
    page.on('response', lambda r: errs.append(f'{r.status}: {r.url[:140]}') if r.status >= 400 else None)
    page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    await page.goto(URL); await page.wait_for_selector('#main[data-screen]')
    if await page.get_by_role('button', name='Saltar asistente').count(): await page.get_by_role('button', name='Saltar asistente').click(); await page.wait_for_timeout(500)
    await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))")
    await page.evaluate("location.hash='#/assistant'"); await page.wait_for_selector('section[aria-label="Estado de la IA"]'); await page.wait_for_timeout(800)
    await page.get_by_label('Modelo', exact=True).select_option('normal')
    t0 = time.time(); await page.get_by_role('button', name='⬇️ Descargar el modelo').click()
    if not await wait_ready(page, errs, 10 * 60): print('AVISO: el modelo Normal no terminó en este equipo'); await b.close(); return
    print(f'Normal: descarga y carga {time.time() - t0:.0f} s')
    S = page.locator('section[aria-label="Historia social"]')
    await S.locator('textarea').first.fill('ir al dentista'); t = time.time(); await S.get_by_role('button', name='✨ Generar').click()
    try:
        await S.locator('p.muted', has_text='Listo en').wait_for(timeout=8 * 60000)
        print(f'--- Historia con el modelo Normal ({time.time() - t:.0f} s):\n' + await S.locator('textarea.ai-out').input_value() + '\n---')
    except Exception: print('AVISO: el modelo Normal no terminó de escribir'); print('\n'.join(errs[-15:]))
    await b.close()

asyncio.run(main())
