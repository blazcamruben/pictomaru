"""Compara el QR de la app con la biblioteca de referencia «qrcode» (misma versión, corrección M y máscara 0)."""
import json, subprocess, sys
import qrcode
from qrcode.util import QRData, MODE_8BIT_BYTE

fails = 0
for text in ['https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU.apk',
             'PICTOMARU', 'Hola, ñandú 123', 'x' * 200, 'y' * 245, 'z' * 280, 'w' * 325, 'v' * 360, 'u' * 410]:
    mine = json.loads(subprocess.check_output(['node', 'tests/qr/matrix.mjs', text]))
    version = (len(mine) - 17) // 4
    q = qrcode.QRCode(version=version, error_correction=qrcode.constants.ERROR_CORRECT_M,
                      mask_pattern=0, border=0)
    q.add_data(QRData(text.encode('utf-8'), mode=MODE_8BIT_BYTE), optimize=0)
    q.make(fit=False)
    ref = [[int(c) for c in row] for row in q.modules]
    diff = sum(a != b for r1, r2 in zip(mine, ref) for a, b in zip(r1, r2))
    print(f'{text[:40]!r}: versión {version}, {len(mine)}x{len(mine)}, módulos distintos: {diff}')
    fails += diff != 0
sys.exit(1 if fails else 0)
