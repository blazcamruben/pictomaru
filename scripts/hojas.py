"""Genera dos hojas de una página: docs/HOJA_FAMILIAS.pdf y docs/HOJA_PROFESORADO.pdf.
Uso: python3 scripts/hojas.py   (necesita reportlab; usa las capturas de docs/capturas)"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Image, Table, TableStyle, Spacer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAP = os.path.join(ROOT, 'docs', 'capturas')
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
pdfmetrics.registerFont(TTFont('Sans', FONT))
pdfmetrics.registerFont(TTFont('Sans-Bold', FONT.replace('.ttf', '-Bold.ttf')))
BRAND, INK = colors.HexColor('#0f8b8d'), colors.HexColor('#16324f')
S = {
    'h1': ParagraphStyle('h1', fontName='Sans-Bold', fontSize=24, leading=29, textColor=BRAND, spaceAfter=2),
    'sub': ParagraphStyle('sub', fontName='Sans', fontSize=11, leading=14.5, textColor=colors.HexColor('#555555'), spaceAfter=8),
    'h2': ParagraphStyle('h2', fontName='Sans-Bold', fontSize=13.5, leading=17, textColor=INK, spaceBefore=6, spaceAfter=2),
    'p': ParagraphStyle('p', fontName='Sans', fontSize=10.8, leading=14.6, spaceAfter=3),
    'cap': ParagraphStyle('c', fontName='Sans', fontSize=8.5, leading=11, textColor=colors.HexColor('#444444'), alignment=1),
    'box': ParagraphStyle('b', fontName='Sans', fontSize=10.4, leading=14, textColor=INK),
}
P = lambda t, s='p': Paragraph(t, S[s])

def shot(name, w, caption):
    path = os.path.join(CAP, name); iw, ih = ImageReader(path).getSize()
    return [Image(path, width=w, height=w * ih / iw), Spacer(1, 2), P(caption, 'cap')]

def two_cols(left, right, lw=9.6 * cm, rw=6.9 * cm):
    t = Table([[left, right]], colWidths=[lw, rw])
    t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 0), ('RIGHTPADDING', (0, 0), (0, -1), 10), ('RIGHTPADDING', (1, 0), (1, -1), 0)]))
    t.spaceBefore = 4
    return t

def box(html):
    t = Table([[P(html, 'box')]], colWidths=[16.5 * cm])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#e7f5f5')), ('BOX', (0, 0), (-1, -1), 1, BRAND),
                           ('LEFTPADDING', (0, 0), (-1, -1), 8), ('RIGHTPADDING', (0, 0), (-1, -1), 8), ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6)]))
    t.spaceBefore = 6; t.spaceAfter = 2
    return t

def footer(c, doc):
    c.saveState(); c.setFont('Sans', 7.5); c.setFillColor(colors.HexColor('#666666'))
    c.drawString(2 * cm, 1.25 * cm, 'PICTOMARU 1.17 · Gratis y de código abierto (GPL-3.0) · github.com/blazcamruben/pictomaru · Guía completa: docs/USO.md')
    c.drawString(2 * cm, 0.9 * cm, 'Pictogramas: Sergio Palao. Origen: ARASAAC (arasaac.org). Licencia: CC BY-NC-SA. Propiedad: Gobierno de Aragón.')
    c.restoreState()

def build(out, story):
    doc = SimpleDocTemplate(os.path.join(ROOT, 'docs', out), pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=1.4 * cm, bottomMargin=1.7 * cm,
                            title=story[0].text, author='PICTOMARU')
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return doc

ENTER = ('<b>Entrar:</b> toca <b>🔒</b> (arriba a la derecha), elige tu rol y escribe tu PIN. Para salir, toca el mismo botón. '
         'Si nadie toca la tablet, la sesión se cierra sola a los 10 minutos.').replace('🔒', 'el candado')

familias = [
    P('PICTOMARU · Familias', 'h1'),
    P('Lo que puede hacer la familia, en una página. La app funciona sin internet y los datos se quedan en la tablet.', 'sub'),
    box('<b>Primera vez (5 minutos):</b> toca el candado → «Entrar como familia» → <b>Ajustes → Roles y PIN</b> y crea el PIN de familia (4 a 8 números, que no sea una fecha evidente). '
        'Si el profesorado o la logopeda van a usar la tablet, crea también su PIN.<br/>' + ENTER),
    two_cols([
        P('1. Adaptar la app', 'h2'),
        P('<b>Ajustes</b>: tamaño de botones y texto, voz y velocidad, alto contraste, barrido con pulsador y qué secciones se ven. '
          'El <b>modo bloqueado</b> deja solo Comunicar y Pedir ayuda.'),
        P('2. Su vocabulario', 'h2'),
        P('En Comunicar, <b>Editar tablero</b>: añade pictogramas, <b>fotos</b> de casa y <b>grabaciones con tu voz</b>. '
          '<b>Tableros temáticos</b>: dentista, peluquería, piscina, cumpleaños, supermercado, autobús y playa. '
          '<b>Compartir como imagen</b> envía una categoría por WhatsApp.'),
        P('3. Organizar el día', 'h2'),
        P('<b>Agenda</b> con avisos «En 5 minutos…» para los cambios de actividad · <b>Rutinas</b> paso a paso (con vídeo si ayuda) · '
          '<b>Cuenta atrás</b> para cumpleaños o excursiones · <b>Listas</b> para tachar · <b>Cuentos</b> con pictogramas.'),
    ], shot('22-cuaderno.jpg', 6.9 * cm, 'Cuaderno: nota del cole y mensaje de casa')),
    P('4. Cuaderno casa‑cole («Hoy he…»)', 'h2'),
    P('Muestra con pictogramas lo que ha hecho en el día. El colegio escribe su <b>nota</b> y la familia, el <b>mensaje de casa</b>; '
      'con «Contar mi día» lo dice en voz alta. Funciona si la tablet va con el niño o la niña entre casa y el cole.'),
    P('5. Seguimiento', 'h2'),
    P('<b>Observaciones</b>, <b>Registro ABC</b> cuando hay conductas difíciles (qué pasó antes, qué hizo, qué pasó después) e <b>informes</b> en PDF '
      'para el pediatra, la logopeda o el orientador; <b>Hábitos</b> (sueño, comidas, baño) y <b>Pasaporte de comunicación</b> para quien le conoce por primera vez. Si hay PIN de profesional o de profesor, los <b>objetivos</b> los gestionan ellos y la familia los ve.'),
    P('6. Copia de seguridad cada semana', 'h2'),
    P('Los datos <b>solo están en esta tablet</b>. La app avisa cada 7 días: <b>Ajustes → Copias</b> → guarda el archivo en Drive, el correo o un ordenador. '
      ),
    box('<b>¿Cambiar de tablet o llevar el perfil a otra?</b> Usa <b>Pasar a otra tablet</b>: crea un archivo cifrado con contraseña que se envía por Bluetooth, Quick Share, Drive o correo. '
        'Las tablets <b>no se sincronizan solas</b>.'),
]

profes = [
    P('PICTOMARU · Profesorado', 'h1'),
    P('Rol <b>Profesor/a</b>: aulas, material, objetivos, evaluación e informes. No puede cambiar los Ajustes, hacer copias ni borrar perfiles (eso es de la familia o de quien administra la tablet).', 'sub'),
    box('<b>Primera vez:</b> la familia o el centro crea tu PIN en <b>Ajustes → Roles y PIN</b> (rol Profesor). ' + ENTER),
    two_cols([
        P('1. Crear el aula', 'h2'),
        P('<b>Panel de clase → Crear aula</b>: nombre y alumnos. Cada alumno es un <b>perfil</b> de la tablet; el profesor puede crear perfiles nuevos.'),
        P('2. El día a día', 'h2'),
        P('<b>Pasar lista</b> · <b>Asamblea</b> (día, tiempo, menú, resumen) con <b>Modo proyector</b> para la pizarra digital · '
          '<b>Turnos</b> · <b>Semáforo de ruido</b> · <b>Normas</b> · <b>Texto a pictogramas</b> para explicarle algo al momento.'),
        P('3. Repartir material', 'h2'),
        P('<b>Repartir al aula</b> copia una rutina, historia social, actividad de agenda o categoría a todos los alumnos a la vez. '
          'Hay <b>9 plantillas de rutinas de clase</b> en Rutinas (llegar a clase, recreo, comedor, simulacro…).'),
    ], shot('21-asamblea.jpg', 6.9 * cm, 'Asamblea (con modo proyector)')),
    two_cols(shot('20-panel-clase.jpg', 6.9 * cm, 'Panel de clase: resumen por alumno'), [
        P('4. Evaluar', 'h2'),
        P('<b>Objetivos</b> por alumno o para todo el aula, registrados como Conseguido, Con apoyo, En proceso o No conseguido · '
          '<b>Evaluar en rejilla</b> (toda la clase en una tabla) · <b>Gráficas</b> de frases, asistencia, logro y emociones · '
          '<b>Informe de la clase</b> y <b>informe trimestral</b> en PDF o CSV · <b>Registro ABC</b> de conducta.'),
        P('5. Comunicación con casa', 'h2'),
        P('En el <b>Cuaderno</b> de cada alumno escribe la <b>nota del colegio</b>; la familia responde con su mensaje.'),
    ], lw=6.9 * cm, rw=10.2 * cm),
    P('6. Imprimir', 'h2'),
    P('<b>Imprimir tableros</b>: PDF A4 con pictogramas para plastificar (patio, comedor, baño). <b>Cartel QR</b> para que las familias descarguen la app gratis.'),
    box('<b>¿Una tablet por alumno?</b> Prepara el material en tu tablet y envíalo con <b>Pasar a otra tablet</b> (sin internet: Bluetooth, Quick Share, Drive o correo). '
        'Las tablets <b>no se sincronizan solas</b>. Lo más sencillo: que el alumno lleve su tablet entre casa y el cole, y cada adulto entre con su PIN.'),
]

for name, story in [('HOJA_FAMILIAS.pdf', familias), ('HOJA_PROFESORADO.pdf', profes)]:
    build(name, story)
    print('Escrito docs/' + name)
