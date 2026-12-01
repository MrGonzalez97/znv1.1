# Zombie-nvenidos v1.07 — Interiores agrícolas

- Granero y depósito: búsqueda de muebles mediante el panel de botín común (recoger uno, recoger todo, cerrar).
- La recogida ya no es automática: las existencias restantes se conservan por mueble y se guardan en la partida.
- Migración de partidas v1.06: un mueble anteriormente vaciado continúa vacío, y uno sin registrar conserva su contenido inicial.
- Corregida la salida de ambos edificios para reaparecer delante de la fachada y fuera de su colisión.
- Entrada/salida con Espacio, cierre inmediato de la puerta, y bloqueo de doble pulsación accidental al entrar.
- El exterior del mundo continúa visible en los márgenes del interior agrícola.
- Colisión con los muebles del interior y funcionamiento del panel estándar también con controles táctiles.
- Cooperativo: añadido botín agrícola al arbitraje del servidor para impedir recogidas duplicadas entre usuarios.
- Metadatos de PWA, caché y versión actualizados a 1.07.

## Verificación

Validación sintáctica de JavaScript del cliente y servidor mediante Node. Comprobación de igualdad exacta del HTML local y online, contenido e integridad del ZIP. El navegador de pruebas impide abrir el juego y NO se completaron pruebas de juego ni de cooperativo en vivo.
