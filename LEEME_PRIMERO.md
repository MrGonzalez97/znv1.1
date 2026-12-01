# Zombie-nvenidos v0.93 — Online / PWA

Este es el **juego cooperativo** con el hospital interior nuevo integrado en la parcela 10. El juego también sigue funcionando en escritorio y se puede añadir a la pantalla de inicio de Android (Chrome) y iPhone (Safari).

## Subir a Render
1. Extraer **el contenido** de esta carpeta y subirlo a la raíz del repositorio de GitHub conectado a Render.
2. Render: Web Service / Node, `npm install` y `npm start`, plan Free si sigue disponible.
3. Una vez desplegado, cerrar y volver a abrir la PWA instalada. La caché es `zombie-nvenidos-v0.93`.

## Interior del hospital
- Cinco salas (101 a 105), cafetería, recepción y hall.
- Solo se puede circular por las zonas transitables autorizadas y los conectores entre las habitaciones y el pasillo. Paredes y muebles tienen colisión.
- Pasajes interiores libres, sin hojas de puertas (de acuerdo con el último plano aprobado).
- Dos zombis iniciales por sala y cafetería, ocho adicionales en recepción (4+4): 20 en total.
- Una única probabilidad del 25 % de que aparezca un zombi más en la región violeta de una sala al morir sus dos zombis iniciales.
- 30 ubicaciones de botín, 16 equipos destruibles, y luces con un 50 % de probabilidad de parpadear lentamente frente a funcionar de manera estable.
- El basurero azul solo puede dar pistola, katana, municiones, cigarrillos o Molotov.

## Compatibilidad de partidas
El hospital interior usa un diseño de guardado `interiorVersion: 85`. Al cargar una partida antigua, sus datos **interiores** del hospital se regeneran en la primera entrada para adecuarse al nuevo plano; el resto de la ciudad y el exterior del hospital se conservan.
Exportá una copia de tu partida antes de actualizar si necesitás conservar el estado anterior.

## Estado de pruebas
Pasaron sintaxis JavaScript, inicio local de ambos clientes, 20 zombis iniciales sobre suelo permitido, accesibilidad de los 30 contenedores, pruebas de conectividad de los seis ambientes, tercer zombi y arbitraje simulado del servidor para botín y equipos. No se verificó todavía una partida real entre varios teléfonos por Internet.


## Cambios v0.88
- Tamaño de Hierro y Cobre reducido en el suelo y barra/inventario.
- Colisión del escritorio de recepción ajustada para facilitar la circulación a ambos costados y un poco más abajo.
- Dormir en cooperativo: el adelanto nocturno de cada jugador es privado mientras duerme. Al levantarse, el servidor verifica el intervalo, consolida el adelanto y transmite inmediatamente la hora compartida a todos.
- El modo offline conserva el avance acelerado de tiempo anterior.


Version agrícola v1.03: ver CAMBIOS_V103.md.
