# Zombie-nvenidos v0.96

- Los sonidos asociados a zombis (`near`, `lunge`, `zombieHurt`, `zombieWalk`, `zombieChase`) se reproducen con 70% del volumen anterior (ganancia ×0,70).
- El sonido `molotovImpact` se reproduce con 120% del volumen anterior (ganancia ×1,20).
- Las ventanas de casas (índices 2 a 5) y la puerta principal (índice 0) tienen, **cada una por separado**, 60% de probabilidad de empezar trancadas al crear una casa nueva. Los guardados existentes mantienen sus estados previos.
- Al terminar de cruzar una ventana de casa intacta se cierra sola, tanto al entrar como al salir; no se cierra una ventana destruida. También se aplica al finalizar el cruce de zombis.
- Misma implementación del juego en el HTML local y `index.html` online; se actualiza el caché a 0.96.
- Los efectos MP3 empleados son los integrados en v0.95 y conservan los nombres y asignaciones ya aprobadas. No se adjuntaron nuevos archivos MP3 en esta solicitud.

Prueba pendiente: ejecutar y validar en el navegador y en el servidor Render.
