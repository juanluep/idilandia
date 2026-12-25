# La Actualización: encargo de desarrollo

Eres el programador de un videojuego móvil, regalo para un departamento de I+D+i de 10 personas.
Debe estar publicado el 5 de enero. Prioriza que sea jugable y divertido antes que completo.

## Reglas de trabajo
- Trabaja por fases. Al final de cada una, explica cómo probarla en el móvil y **espera mi visto bueno**.
- Stack: Phaser (última versión estable), TypeScript y Vite. Comprueba la API en su documentación oficial.
- Web instalable (PWA), sin backend. El resultado es una carpeta estática.
- Todo en español: textos y comentarios del código.
- Personajes, frases, enemigos y valores de equilibrio en ficheros de datos (`src/data/*.json`), para editarlos sin tocar código.

## El juego
Supervivencia por oleadas (estilo "survivors"), pixelart.
- Pantalla vertical, base lógica 360x640, escalada a cualquier móvil.
- Un solo pulgar: joystick virtual que aparece donde tocas. El ataque es automático. Teclado en PC.
- Partida de unos 4 minutos: oleadas crecientes y jefe final en el minuto 3:30.
- Al subir de nivel se elige una mejora entre tres.
- Escenario: la oficina real de I+D+i (ver «Escenario»).

### Mecánicas propias
1. **Actualizaciones** de *InNube Solutions*, el proveedor. Cada minuto aparece un aviso y algo se rompe durante 20 segundos:
   - "Actualizado Contabilidad": caen Transporte y los partes de horas (dejan de aparecer relojes).
   - "Actualizado RRHH": cae el Taller (tu arma se atasca a ratos).
   - "Campos renombrados": el marcador muestra nombres absurdos (`x_studio_campo_1`).
2. **Gantt**: barra siempre visible. Se avanza recogiendo relojes de "horas imputadas". Si se retrasa, se pone roja y los jefes presionan.
3. **Jefes que estorban**: Oliver y César interrumpen con "Actualizar el Gantt" o "Deja todo y haz esto" (objetivo urgente con cuenta atrás). Si juegas con uno de ellos, solo interrumpe el otro.
4. **El elefante**: al fondo de la oficina hay un elefante con la etiqueta "Community". Nadie lo menciona. Crece durante la partida. Es el gancho de capítulos futuros.

## Personajes jugables
Los 10 usan uno de cinco comportamientos de arma: disparo, área, órbita, rebote y apoyo/rastro.

| id | Nombre | Arma | Tipo | Frases |
|---|---|---|---|---|
| ruben | Rubén | Pala de pádel | rebote | "Esto es brutal", "Canela pura", "Todo bien" |
| mike | Mike | Consultas SQL Server | área | "¿Eso qué es?", "En 2015 César dijo que era así" |
| juan | Juan | Montaditos | disparo | "Buenos días, compañero", "Me voy al Rocío" |
| eduardo | Eduardo | Sprint | rastro | "El pueblo es muy chico" |
| enrique | Enrique | Aceitunas de Dos Hermanas | órbita | "En Dos Hermanas se inventaron los buñuelos de bacalao", "¡La mayor exportadora de aceitunas!" |
| vicky | Vicky | Espumillón | órbita | "¡Ya es Navidad!", "Odio a Dani Urgente" |
| juanlu | Juanlu | Robot de automatización | apoyo | "Ayer fue día de Blanco", "Odio a Álex Cruzado" |
| pablo | Pablo | Balón | rebote | "Este está to loco", "El pobre está malito" |
| oliver | Oliver | Diagramas de Gantt | disparo | "El Gantt", "¿Está el Gantt?", "Actualizar el Gantt" |
| cesar | César | Vapper | área aleatoria | "Porque yo lo digo", "Es como las líneas paralelas que se juntan" |

## Secundarios (nombres paródicos a propósito; no usar los reales)
- **Balero** (jefe final, "La Gran Actualización"): "Valero arregla" pasa a ser "Balero arregla". También: "¡Entro a cuchillo y lo arreglo!", "Se nos olvidó una actualización", "Como soy tan buen programador, me cuesta explicarlo", "Esto no es culpa mía".
- **Quino** (aliado): aparece de vez en cuando y cura.
- **Dani Urgente** (enemigo): lanza oleadas de tickets, correos y llamadas.
- **Álex Cruzado** (enemigo): escudo que reduce tu daño.
- **Don Javier** (élite, poco frecuente): "¿A quién puedo echar?"

Enemigos comunes: bug, ticket, correo, cron caído, Excel gigante.

## Arte
- Sprites en `assets/originales/<id>.png` (cuadrados, fondo magenta #FF00FF) y `juanlu_robot.png`.
- Crea un script que quite el magenta (con tolerancia y sin dejar halo), recorte y reduzca a unos 128 px de alto con vecino más próximo, alineando todos por los pies.
- Si falta un sprite, usa una figura provisional con su inicial. El juego nunca debe fallar por eso.
- Sin animación por fotogramas: balanceo, rebote y volteo por código.
- Enemigos y escenario: pixelart sencillo generado por ti, con la misma estética.
- Sonidos sencillos generados por código, con botón de silencio.

## Escenario: la oficina
Mapa de 1920x1080 (mayor que la pantalla; la cámara sigue al jugador). Vista cenital. Guardar en `src/data/oficina.json`.
Coordenadas como `x, y, ancho, alto`:

| Elemento | Zona |
|---|---|
| Armarios | 0, 0, 1050, 169 |
| Rack | 1077, 0, 228, 84 |
| Fuente de agua (garrafa) | 1217, 118, 88, 85 |
| Baño (no accesible) | 1305, 0, 615, 316 |
| Cocina | 0, 229, 140, 311 |
| Mesa comedor | 178, 247, 176, 274 |
| Mesas de trabajo (arriba) | 507, 261, 614, 247 |
| Mesas de trabajo (abajo) | 47, 768, 1134, 210 |
| Despacho de Oliver | 1305, 316, 615, 382 |
| Mesa de Oliver | 1563, 454, 100, 244 y 1663, 591, 257, 107 |
| Despacho de César | 1305, 698, 615, 382 |
| Mesa de César | 1366, 840, 105, 240 y 1471, 840, 326, 120 |

- Pared en x=1305 desde y=316, con puertas al despacho de Oliver (y 507 a 667) y al de César (y 724 a 884). Pared entre despachos en y=698.
- Puerta de entrada a la izquierda (y 575 a 735). Ventanas a la izquierda, abajo y a la derecha.
- Cada personaje empieza junto a su puesto: Rubén y Mike en las mesas de arriba (Rubén a la izquierda); Enrique, Juan, Vicky, Eduardo, Juanlu y Pablo en las de abajo, en ese orden de izquierda a derecha; Oliver y César en sus despachos.
- Oliver y César aparecen saliendo por la puerta de su despacho.
- El jugador choca con muebles y paredes. Los enemigos los atraviesan (son incidencias digitales).
- El elefante asoma en el hueco central, semitransparente y sin colisión, sin tapar la acción.

### Ambiente
- Navidad: espumillón en mesas y paredes, un Papá Noel pegado en el cristal y un reno en la puerta del baño.
- Detalles: mamparas de cristal con marco gris oscuro, suelo de baldosa gris, mesas de madera clara, cafetera roja, perchero con sombrero, chalecos reflectantes amarillos, camión de juguete sobre una mesa y pizarra con garabatos ilegibles.
- Pantalla de inicio: la fachada de la oficina, un edificio bajo de paneles cuadrados negros, blancos y grises, con tres ventanas y aparatos de aire en el tejado.

## Fases
1. **Núcleo**: movimiento, un arma, un enemigo, vida, fin de partida. Con figuras provisionales.
2. **Sistemas**: mapa de la oficina con colisiones, cinco comportamientos de arma, mejoras, oleadas y jefe final.
3. **Sabor**: actualizaciones, Gantt, jefes, secundarios, frases y elefante.
4. **Arte y menús**: decoración de la oficina, sprites reales, selección de personaje, pantallas de inicio y final.
5. **Publicación**: PWA, Dockerfile con nginx, etiqueta `noindex` y acceso protegido con contraseña (hay caras de compañeros).

## Criterios de aceptación
- Se juega con fluidez en Android (Chrome) y iPhone (Safari).
- Se entiende sin instrucciones.
- Un jugador normal llega al jefe final al segundo o tercer intento.
