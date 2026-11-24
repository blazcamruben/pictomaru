# Revisión externa de Grok (24/11/2026)

A petición de Rubén, Claude pidió a **Grok (xAI, modelo Expert)** una revisión crítica de PICTOMARU 1.1 comparándola con apps profesionales de CAA (Proloquo2Go, TD Snap, Grid 3, LetMeTalk, AsTeRICS Grid, CPA) y con las buenas prácticas clínicas. Se le envió solo un resumen de funciones y arquitectura (sin código ni datos personales).

**Conclusión de Grok:** la arquitectura es sólida; el problema principal era de diseño comunicativo. El tablero estaba organizado solo por categorías, sin vocabulario núcleo en posiciones fijas, sin colores por tipo de palabra y sin lenguaje progresivo.

## Propuestas y estado

| # | Propuesta de Grok | Estado en 1.2 |
|---|---|---|
| 1 | Vocabulario núcleo con posiciones fijas | ✅ Categoría «Núcleo» (36 palabras de alta frecuencia) como primera página y **barra núcleo fija** con 6 palabras en todas las categorías. Se añade una vez a los perfiles existentes. |
| 2 | Colores Fitzgerald por tipo de palabra | ✅ 10 tipos con color (personas amarillo, verbos verde, cosas naranja…), activado por defecto, con leyenda y opción de desactivar. Elegible en el editor. |
| 3 | Lenguaje progresivo sin mover posiciones | ✅ Cada pictograma tiene «visible desde nivel 1-5»; el perfil tiene un nivel; los ocultos dejan su **hueco** para no romper la memoria motora. |
| 4 | Predicción priorizando núcleo | ✅ Las sugerencias ponderan el vocabulario núcleo (×1,5) además de frecuencia personal y palabra anterior. |
| 5 | Morfología básica del español | ✅ Conjugación en presente del primer verbo tras un pronombre (≈35 irregulares + regulares), negación y verbos tipo «gustar» («yo + no + gustar» → «no me gusta»). Desactivable. |
| 6 | Modo modelado para el interlocutor | ✅ Botón «Modelar»: lo que toca el adulto se dice y se resalta sin alterar la frase; se cuenta en el seguimiento. |
| 7 | Escenas visuales con zonas táctiles | ⏳ Pendiente (siguiente propuesta a implementar). |
| 8 | Más escenarios de práctica generados desde el tablero del perfil | ⏳ Pendiente. |
| 9 | Tablero imprimible del núcleo con colores | ◐ Existe el tablero imprimible; falta aplicar los colores Fitzgerald al impreso. |
| 10 | Métricas de uso y protocolo con usuarios reales | ◐ Métricas locales en Seguimiento: palabras por frase, cambios de categoría por frase, % de núcleo, palabras por minuto y modelado. **Falta el piloto con 3-5 usuarios y logopedas**, que no puede hacer una IA. |

## Riesgos señalados y respuesta

- *Datos sin cifrar en el dispositivo*: se mantiene y se informa con claridad; las copias sí se cifran.
- *Módulos extra que diluyen el foco*: se pueden ocultar por perfil; Comunicar sigue siendo la pantalla principal.
- *Barrido sin validar con usuarios de pulsador*: pendiente de pruebas reales.
- *Licencia ARASAAC no comercial*: documentada.

## Lo que Grok recomienda NO hacer (y estamos de acuerdo)

Sincronización en la nube y cuentas, IA generativa, más módulos tipo «todo en uno», imponer un único sistema de color o tamaño, distribución comercial sin aclarar la licencia, mensajería remota.
