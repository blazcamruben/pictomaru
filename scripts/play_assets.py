"""Imágenes para la ficha de Google Play (y F-Droid): icono 512, gráfico destacado 1024×500 y capturas de móvil y de
tablet de 10", hechas con la app real en Chrome. Uso: python3 scripts/play_assets.py [--chrome /ruta/chrome]
Se guardan en fastlane/metadata/android/es-ES/images/ (formato de fastlane, que entienden Google Play y F-Droid)."""
import asyncio, os, shutil, argparse, threading, functools, http.server, socketserver
from PIL import Image, ImageDraw, ImageFont
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'fastlane', 'metadata', 'android', 'es-ES', 'images')
ap = argparse.ArgumentParser(); ap.add_argument('--chrome', default=os.environ.get('CHROME_PATH', shutil.which('google-chrome') or shutil.which('chromium') or '/usr/bin/google-chrome')); args = ap.parse_args()

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.join(ROOT, 'www')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://localhost:{srv.server_address[1]}/index.html'
BRAND = (11, 122, 117)

def font(size, bold=True):
    for f in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf']:
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()

def graphics():
    os.makedirs(OUT, exist_ok=True)
    icon = Image.open(os.path.join(ROOT, 'src', 'icons', 'icon-512.png')).convert('RGBA'); icon.save(os.path.join(OUT, 'icon.png'))
    fg = Image.new('RGB', (1024, 500), BRAND); d = ImageDraw.Draw(fg)
    for i in range(500): d.line([(0, i), (1024, i)], fill=(11, 122 - i // 12, 117 + i // 10))
    ic = icon.resize((300, 300)); fg.paste(ic, (70, 100), ic)
    d.text((410, 140), 'PICTOMARU', font=font(76), fill='white')
    d.text((414, 245), 'Comunicación con pictogramas', font=font(36, False), fill='white')
    d.text((414, 295), 'y voz, en casa y en el cole', font=font(36, False), fill='white')
    d.text((414, 365), 'Gratis · Sin anuncios · Sin cuentas', font=font(28), fill=(255, 230, 140))
    fg.save(os.path.join(OUT, 'featureGraphic.png'))

async def shots(browser, folder, vw, vh, scale):
    path = os.path.join(OUT, folder); shutil.rmtree(path, ignore_errors=True); os.makedirs(path)
    ctx = await browser.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=scale, locale='es-ES')
    await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}; window.speechSynthesis&&(speechSynthesis.speak=()=>{});")
    await ctx.route('https://api.github.com/**', lambda r: r.fulfill(status=404, body='{}'))
    p = await ctx.new_page(); await p.goto(BASE); await p.wait_for_selector('#main[data-screen]')
    if await p.get_by_role('button', name='Saltar asistente').count(): await p.get_by_role('button', name='Saltar asistente').click(); await p.wait_for_timeout(400)
    ST = "import('./js/core/store.js').then(({store})=>{%s})"
    await p.evaluate(ST % "return store.updateProfileMeta(store.meta.active,{name:'Lucas',avatar:'🦁'})")
    await p.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())")
    n = [0]
    async def snap(route, prep=None, wait=900):
        await p.evaluate(f"location.hash='#/{route}'"); await p.wait_for_timeout(wait)
        if prep: await prep()
        await p.add_style_tag(content='.toast,#toasts{display:none!important}')
        await p.evaluate('window.scrollTo(0,0)'); await p.wait_for_timeout(300)
        n[0] += 1; await p.screenshot(path=os.path.join(path, f'{n[0]:02d}.png'))
    async def phrase():
        for w in ['Yo', 'Querer', 'Beber']:
            b = p.locator('#board .picto', has_text=w).first
            if await b.count(): await b.click(); await p.wait_for_timeout(150)
    await snap('home')
    await snap('communicate', phrase)
    await snap('agenda')
    async def ring():
        for _ in range(2):
            b = p.get_by_role('button', name='✓ Hecho')
            if await b.count(): await b.click(); await p.wait_for_timeout(200)
    await snap('routines/play/r-manana', ring)
    await snap('games')
    await snap('games/puzzle', wait=2500)
    await snap('tales/lib/song-pollitos')
    await snap('emotions')
    await ctx.close()

async def main():
    graphics()
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=args.chrome, args=['--no-sandbox'])
        await shots(b, 'phoneScreenshots', 360, 640, 3)          # 1080 × 1920
        await shots(b, 'tenInchScreenshots', 1280, 800, 2)       # 2560 × 1600
        await b.close()
    print('Imágenes en', OUT)
asyncio.run(main())
