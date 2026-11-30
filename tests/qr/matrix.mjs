// Imprime la matriz QR que genera la app para un texto (para compararla con una biblioteca de referencia).
import { qrMatrix } from '../../src/js/core/qr.js';
const m = qrMatrix(process.argv[2]);
process.stdout.write(JSON.stringify(m.map(r => r.map(Number))));
