"""Control con la cara con el motor REAL (MediaPipe Face Landmarker) en la integración continua, sin internet.

Chrome usa como cámara un vídeo hecho con una foto de una cara de verdad: la astronauta Eileen Collins (NASA, dominio
público), que viene con scikit-image. Se comprueba que se ve la cara, que sonríe, que tiene los ojos abiertos, que al dar
la vuelta a la foto la nariz apunta al otro lado y que sin cara no se inventa nada.
Uso: python3 tests/net/face_real.py --chrome /ruta/chrome
"""
import asyncio, argparse, functools, http.server, json, os, socketserver, tempfile, threading
from PIL import Image, ImageOps
from skimage import data
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser(); ap.add_argument('--chrome', default='/usr/bin/google-chrome'); ap.add_argument('--dir', default=os.path.join(ROOT, 'www')); args = ap.parse_args()
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=args.dir)); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_address[1]}/index.html'

def y4m(img):
    w, h = 640, 480; y, u, v = img.convert('RGB').resize((w, h)).convert('YCbCr').split(); u = u.resize((w // 2, h // 2)); v = v.resize((w // 2, h // 2))
    f = tempfile.NamedTemporaryFile(suffix='.y4m', delete=False); f.write(f'YUV4MPEG2 W{w} H{h} F15:1 Ip A1:1 C420jpeg\n'.encode())
    for _ in range(15): f.write(b'FRAME\n' + y.tobytes() + u.tobytes() + v.tobytes())
    f.close(); return f.name

async def look(p, img):
    ctx = await p.chromium.launch_persistent_context(tempfile.mkdtemp(prefix='pm-cara-'), executable_path=args.chrome, viewport={'width': 1100, 'height': 820},
        args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', f'--use-file-for-fake-video-capture={y4m(img)}'])
    await ctx.route(lambda u: not u.startswith('http://localhost'), lambda r: r.abort())
    page = ctx.pages[0]; errs = []; out = []
    page.on('pageerror', lambda e: errs.append(str(e))); page.on('request', lambda r: out.append(r.url) if not r.url.startswith(('http://localhost', 'data:', 'blob:')) else None)
    await page.goto(URL); await page.wait_for_selector('#main[data-screen]')
    if await page.get_by_role('button', name='Saltar asistente').count(): await page.get_by_role('button', name='Saltar asistente').click(); await page.wait_for_timeout(500)
    await page.evaluate("async()=>{const {store}=await import('./js/core/store.js');store.settings.face={...store.settings.face,on:true,mode:'head',select:'dwell',dwell:5000};await store.save();await store.flush();location.hash='#/home'}")
    r = {}
    for _ in range(60):
        await page.wait_for_timeout(500)
        r = await page.evaluate("""async()=>{const m=await import('./js/core/facecontrol.js'),s=m.active();if(!s)return {estado:'sin sesión'};
            const t=performance.now(),f=s.eye?.video&&s.ready!==undefined?(()=>{try{return s.eye.read(t)}catch(e){return {error:String(e)}}})():null;return {estado:s.state,f,ms:Math.round(performance.now()-t),punto:!s.dot.hidden}}""")
        if r.get('estado') == 'Cámara activa' or (r.get('estado') == 'No veo la cara' and _ > 14) or 'Sin' in r.get('estado', ''): break
    await ctx.close(); return r, errs, out

async def main():
    face = Image.fromarray(data.astronaut()).crop((90, 0, 410, 240)); blank = Image.new('RGB', (640, 480), (120, 140, 150))
    async with async_playwright() as p:
        a, e1, n1 = await look(p, face); b, e2, n2 = await look(p, ImageOps.mirror(face)); c, e3, n3 = await look(p, blank)
    for n, r in (('cara', a), ('al revés', b), ('sin cara', c)): print(n, json.dumps(r, ensure_ascii=False))
    print('errores', (e1 + e2 + e3)[:3], '· peticiones a internet', sorted(set(n1 + n2 + n3))[:5])
    fa, fb = a.get('f') or {}, b.get('f') or {}
    ok = (a['estado'] == b['estado'] == 'Cámara activa' and a['punto'] and fa['smile'] > .4 and fa['blink'] < .45 and abs(fa['yaw'] + fb['yaw']) < .08 and abs(fa['pitch'] - fb['pitch']) < .08 and .2 < fa['pitch'] < .8
          and c['estado'] == 'No veo la cara' and not c['punto'] and not (e1 + e2 + e3))
    print('OK' if ok else 'FALLO', ': control con la cara con una cara de verdad'); raise SystemExit(0 if ok else 1)
asyncio.run(main())
