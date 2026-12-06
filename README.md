# Simulador eléctrico domiciliario

Aplicación web didáctica en español con un banco de circuitos sobre grilla. Incluye cuatro circuitos residenciales de ejemplo, llaves simples, de combinación y de cruz, lámparas y protecciones.

## Uso

Desde la carpeta del proyecto, iniciá un servidor local con `python -m http.server 8000` y abrí `http://localhost:8000` en un navegador moderno. Usá los controles «+», «−» y «Ver todo» para acercar, alejar y encuadrar el esquema. Arrastrá un componente de la biblioteca al esquema o hacé clic para agregarlo; luego podés moverlo por la grilla. Hacé clic en las llaves o protecciones para accionarlas. Conectá dos bornes haciendo clic en cada uno. Los cables se muestran sobre los componentes para que sus conexiones sigan visibles. Seleccioná un cable para mostrar su punto amarillo y arrastralo para cambiar la ruta; también podés usar «Curvar cable» o «Enderezar cable». Usá «Quitar cable» o Supr para eliminar el cable seleccionado. Seleccioná un componente y usá «Eliminar componente» o Supr para quitarlo junto con sus conexiones; la alimentación principal no se puede eliminar. La aplicación no requiere dependencias adicionales. Para ejecutar las pruebas del modelo, necesitás Node.js y podés correr:

```sh
npm test
```

## Publicación de prueba

La demo está publicada en [GitHub Pages](https://hectorallotecnica3mdp.github.io/SED/). GitHub Pages sirve los archivos estáticos desde la raíz de la rama de prueba configurada; cada actualización de esa rama inicia un nuevo despliegue y no hace falta compilar la aplicación.

## Alcance y límites

La aplicación representa un modelo conceptual de continuidad eléctrica: cada circuito controla su propia lámpara; en combinación y cruz, la ruta entre terminales cambia según la posición de las llaves. El tablero reúne fotografías de referencia de un diferencial bipolar y termomagnéticas bipolares sobre un riel DIN; muestran alimentación por los bornes superiores y salida por los inferiores, y cada protección derivada actúa solo sobre su circuito. La lámpara tiene un borne lateral en la rosca y otro en el contacto inferior del culote. Los componentes pueden moverse y las conexiones se editan por terminales y puntos de curva.

El esquema no está a escala ni modela magnitudes eléctricas, fallas reales, conductores, calibres ni el comportamiento completo de una instalación. Las llaves se representan como gráficos SVG estilizados; las fotos de las protecciones son referencias visuales y no modelos eléctricos interactivos del producto. Los colores de los trazos solo ayudan a distinguir conexiones de la maqueta; no declaran identificación normativa.

Es material educativo y no reemplaza asesoramiento profesional, documentación técnica ni certificación de instalaciones. No se presentan valores ni requisitos como conformes a una normativa.

## Referencias normativas futuras

Antes de incorporar reglas a la simulación, cada una debe verificarse contra una fuente oficial vigente y revisarse por personal competente. Esto incluye consultar la edición aplicable de AEA 90364 y las reglamentaciones locales correspondientes a la jurisdicción. Registrar la fuente, edición/fecha, alcance y responsable de revisión junto a cada regla. Hasta contar con esa verificación, el simulador no afirma conformidad normativa.
