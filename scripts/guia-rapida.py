"""Genera docs/GUIA_RAPIDA.pdf (guía rápida para familias y profesorado) con las capturas de docs/capturas.
Uso: python3 scripts/guia-rapida.py   (necesita reportlab)"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle, PageBreak, KeepTogether

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAP = os.path.join(ROOT, 'docs', 'capturas')
OUT = os.path.join(ROOT, 'docs', 'GUIA_RAPIDA.pdf')
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
pdfmetrics.registerFont(TTFont('Sans', FONT))
pdfmetrics.registerFont(TTFont('Sans-Bold', FONT.replace('.ttf', '-Bold.ttf')))

BRAND = colors.HexColor('#0f8b8d')
st = {
    'h1': ParagraphStyle('h1', fontName='Sans-Bold', fontSize=26, leading=31, textColor=BRAND, spaceAfter=6),
    'h2': ParagraphStyle('h2', fontName='Sans-Bold', fontSize=15, leading=19, textColor=colors.HexColor('#16324f'), spaceBefore=10, spaceAfter=4),
    'p': ParagraphStyle('p', fontName='Sans', fontSize=11, leading=15.5, spaceAfter=4),
    'small': ParagraphStyle('s', fontName='Sans', fontSize=8.5, leading=11, textColor=colors.HexColor('#555555')),
    'cap': ParagraphStyle('c', fontName='Sans', fontSize=9, leading=12, textColor=colors.HexColor('#444444'), alignment=1),
}
P = lambda t, s='p': Paragraph(t, st[s])

def shot(name, w=7.6 * cm, caption=''):
    path = os.path.join(CAP, name)
    from reportlab.lib.utils import ImageReader
    iw, ih = ImageReader(path).getSize()
    return [Image(path, width=w, height=w * ih / iw), P(caption, 'cap')]

def pair(a, b):
    t = Table([[a, b]], colWidths=[8.4 * cm, 8.4 * cm])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 2), ('RIGHTPADDING', (0, 0), (-1, -1), 2)]))
    return t

def footer(c, doc):
    c.saveState(); c.setFont('Sans', 8); c.setFillColor(colors.HexColor('#666666'))
    c.drawString(2 * cm, 1.45 * cm, 'PICTOMARU · Guía rápida')
    c.drawString(2 * cm, 1.05 * cm, 'Pictogramas: Sergio Palao. Origen: ARASAAC (arasaac.org). Licencia: CC BY-NC-SA. Propiedad: Gobierno de Aragón.')
    c.drawRightString(A4[0] - 2 * cm, 1.45 * cm, str(doc.page)); c.restoreState()

story = [
    P('PICTOMARU · Guía rápida', 'h1'),
    P('Aplicación gratuita y de código abierto de comunicación aumentativa (CAA) con pictogramas ARASAAC para tablets y móviles Android. Funciona sin internet y los datos se quedan en el dispositivo.'),
    P('1. Instalar', 'h2'),
    P('Abre en la tablet <b>github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU.apk</b> (o escanea el cartel QR que se crea en <i>Imprimir tableros</i>). Abre el archivo descargado y permite «instalar desde esta fuente». Las versiones siguientes se descargan e instalan desde la propia app.'),
    P('2. Primer uso', 'h2'),
    P('Un asistente de 4 pasos pide el nombre, el tamaño de botones y texto, la velocidad de la voz y un PIN de familia (recomendado). La app incluye una voz natural en castellano que no necesita internet; en <i>Ajustes → Voz</i> puedes elegir otra voz instalada en la tablet, como la de Google.'),
    pair(shot('01-inicio.jpg', caption='Inicio: lo que usa el niño o la niña'), shot('02-comunicar-frase.jpg', caption='Comunicar: tocar pictogramas y «Hablar»')),
    P('3. Comunicar', 'h2'),
    P('Toca pictogramas para formar una frase y pulsa <b>Hablar</b>. El vocabulario núcleo está siempre visible y los colores siguen la clave Fitzgerald (personas, verbos, descriptivos…). También hay teclado, escenas visuales, «Sí / No» y frases favoritas.'),
    PageBreak(),
    P('4. Organizar el día', 'h2'),
    P('<b>Agenda</b> del día y de la semana, <b>Rutinas</b> paso a paso, <b>Primero / después</b> y fichas de motivación, <b>Temporizador</b> visual e <b>Historias sociales</b> para anticipar lo que va a pasar.'),
    pair(shot('04-agenda-semana.jpg', caption='Agenda de la semana'), shot('11-primero-despues.jpg', caption='Primero / después')),
    P('5. Emociones, juegos y práctica', 'h2'),
    P('Diario de emociones, juegos (memoria, parejas, ordenar, leer por sílabas) y práctica de situaciones reales, con pistas visuales cuando hay errores.'),
    pair(shot('07-diario-emocional.jpg', caption='Emociones'), shot('06-juego-memoria.jpg', caption='Juego de memoria')),
    PageBreak(),
    P('6. Familia y profesorado', 'h2'),
    P('Pulsa el botón de modo (arriba a la derecha) para entrar como familia, profesional o profesor. Pon un PIN en <i>Ajustes</i> para que el niño o la niña no cambie la configuración.'),
    P('• <b>Seguimiento</b>: objetivos, registros e informes en PDF o CSV.<br/>'
      '• <b>Panel de clase</b>: crea aulas, pasa lista, asamblea (con <b>modo proyector</b> para la pizarra digital), turnos, semáforo de ruido, normas, evaluación en rejilla e informe trimestral.<br/>'
      '• <b>Gráficas del aula</b>: frases por día, asistencia, logro de objetivos y emociones, con tabla de datos.<br/>'
      '• <b>Imprimir tableros</b>: PDF A4 con pictogramas para plastificar, y cartel con código QR para descargar la app.<br/>'
      '• <b>Pasar a otra tablet</b>: materiales y alumnos (cifrados con contraseña) sin internet.'),
    pair(shot('03-panel-informe.jpg', caption='Seguimiento e informes'), shot('13-nucleo-fitzgerald.jpg', caption='Núcleo con colores Fitzgerald')),
    P('7. Copias de seguridad', 'h2'),
    P('Los datos solo están en esta tablet. La app recuerda cada 7 días hacer una copia (<i>Ajustes → Copias</i>). Guarda el archivo fuera de la tablet: correo, Drive o un ordenador.'),
    P('8. Idiomas', 'h2'),
    P('La voz y el vocabulario núcleo funcionan en castellano, catalán, gallego, euskera e inglés. La parte que usa el niño o la niña (inicio y comunicador) también cambia de idioma; la parte de adultos está en castellano.'),
    Spacer(1, 6),
    P('Código y avisos: github.com/blazcamruben/pictomaru · Licencia GPL-3.0-or-later. Esta guía describe la versión 1.15; las novedades posteriores están en docs/USO.md.', 'small'),
]
SimpleDocTemplate(OUT, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.8 * cm, bottomMargin=2 * cm,
                  title='PICTOMARU · Guía rápida', author='PICTOMARU').build(story, onFirstPage=footer, onLaterPages=footer)
print('Escrito', OUT)
