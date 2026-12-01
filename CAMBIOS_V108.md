# Zombie-nvenidos v1.08 — Granero y depósito

- Interior dimensionado a la fachada física de cada construcción y representado en la ubicación del mapa, con el exterior visible detrás.
- Muebles ubicados contra la pared superior y menús habituales del juego, con existencias persistentes.
- Sprite existente del protagonista (sin avatar sustitutivo) en ambos interiores.
- Eliminado texto de instrucciones debajo de los interiores.
- Teclas de movimiento limpiadas al abrir/cerrar muebles, al entrar/salir y al perder foco.
- Dos montículos de paja en el granero: cada uno determina una única vez en la primera visita un 50 % de aparición de zombi.
- Zombis interiores persiguen y pueden dañar al jugador; se pueden atacar tocándolos o haciendo clic cerca de ellos.
- Metadatos de instalable y caché renovados.

## Alcance de las pruebas
Comprobaciones estáticas de JavaScript (Node), paquete (integridad) y coincidencia exacta del HTML local y online. El navegador del entorno bloqueó navegación tanto por file:// como por servidor local; no se probaron en vivo movimiento, combate, cooperativo ni visualización.
