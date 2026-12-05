"""«Apunta y aprende» con el modelo REAL (MobileNetV4) en la integración continua.

Chrome usa como cámara una foto (el tigre de ejemplo de Transformers.js, de Hugging Face). La prueba descarga el modelo
una vez, pregunta «¿Qué es?» y repite SIN conexión a internet. Uso: python3 tests/net/vision_real.py --chrome /ruta/chrome
"""
import asyncio, io, os, tempfile, threading, functools, http.server, socketserver, argparse, time, urllib.request
from PIL import Image
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser(); ap.add_argument('--chrome', default='/usr/bin/google-chrome'); args = ap.parse_args()
IMG = 'https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/tiger.jpg'

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.join(ROOT, 'www')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_address[1]}/index.html'

def y4m_from(url):
    img = Image.open(io.BytesIO(urllib.request.urlopen(url, timeout=60).read())).convert('RGB')
    w, h = 640, 480; img.thumbnail((w, h)); frame = Image.new('RGB', (w, h), (128, 128, 128)); frame.paste(img, ((w - img.width) // 2, (h - img.height) // 2))
    y, u, v = frame.convert('YCbCr').split(); u = u.resize((w // 2, h // 2)); v = v.resize((w // 2, h // 2))
    f = tempfile.NamedTemporaryFile(suffix='.y4m', delete=False)
    f.write(f'YUV4MPEG2 W{w} H{h} F10:1 Ip A1:1 C420jpeg\n'.encode())
    for _ in range(20): f.write(b'FRAME\n' + y.tobytes() + u.tobytes() + v.tobytes())
    f.close(); return f.name

async def main():
    cam = y4m_from(IMG)
    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(tempfile.mkdtemp(prefix='pm-vis-'), executable_path=args.chrome, viewport={'width': 1100, 'height': 900},
            args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', f'--use-file-for-fake-video-capture={cam}'])
        await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}; window.speechSynthesis&&(speechSynthesis.speak=()=>{});")
        page = ctx.pages[0] if ctx.pages else await ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        async def ask(label):
            await page.goto(URL + '#/look'); await page.wait_for_selector('#main[data-screen]')
            if await page.get_by_role('button', name='Saltar asistente').count(): await page.get_by_role('button', name='Saltar asistente').click(); await page.goto(URL + '#/look')
            t = time.time()
            for _ in range(300):
                await page.wait_for_timeout(1000)
                st = await page.locator('main [role=status]').inner_text()
                ready = await page.evaluate("document.querySelector('.look-video')?.readyState>=2")
                if ready and 'Descargando' not in st and 'primera vez' not in st: break
            await page.get_by_role('button', name='📸 ¿Qué es?').click()
            for _ in range(120):
                await page.wait_for_timeout(500)
                r = await page.locator('.look-result').inner_text()
                if r and 'Mirando' not in r: break
            raw = await page.evaluate('window.__pictomaruVisionLast || []')
            print(f'{label} ({time.time() - t:.0f} s): «{r.strip()}» · lo que ve el modelo: {raw}')
            return r
        r1 = await ask('Con internet (descarga el modelo)')
        # Diagnóstico: la misma foto sin pasar por la cámara, y cómo llega la imagen de la cámara (color medio)
        diag = await page.evaluate("""async (url)=>{
          const b=await createImageBitmap(await (await fetch(url)).blob()), c=document.createElement('canvas'); c.width=c.height=448;
          const side=Math.min(b.width,b.height); c.getContext('2d').drawImage(b,(b.width-side)/2,(b.height-side)/2,side,side,0,0,448,448);
          const v=await import('./js/core/vision.js'); const w=await v.recognize(c); const direct=[window.__pictomaruVisionLast, w.map(x=>x.word)];
          const vid=document.querySelector('.look-video'), k=document.createElement('canvas'); k.width=64; k.height=48; const x=k.getContext('2d'); x.drawImage(vid,0,0,64,48);
          const d=x.getImageData(0,0,64,48).data; let s=[0,0,0]; for(let i=0;i<d.length;i+=4){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2]}
          return {direct, camara:{w:vid.videoWidth,h:vid.videoHeight,rgb:s.map(v=>Math.round(v/(d.length/4)))}};}""", IMG)
        print('Diagnóstico:', diag)
        meta = await page.evaluate("import('./js/core/store.js').then(({store})=>store.meta.vision)")
        await page.screenshot(path=os.path.join(ROOT, 'tests', 'e2e', 'resultados', 'red-apunta-y-aprende.png'))
        await ctx.route(lambda u: not u.startswith('http://localhost'), lambda r: r.abort())
        r2 = await ask('Sin internet')
        await ctx.close()
        bad = [e for e in errs if 'ServiceWorker' not in e]
        ok = 'tigre' in r1 and 'tigre' in r2 and meta and meta.get('ok') and not bad
        print(('OK' if ok else 'FALLO') + f': Apunta y aprende reconoce el tigre con y sin internet · modelo={meta} · errores={bad[:3]}')
        raise SystemExit(0 if ok else 1)
asyncio.run(main())
