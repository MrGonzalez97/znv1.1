# Verificaciones de v0.85

- JS cliente online, offline, servidor Node: sintaxis correcta (`node --check`).
- Ejecución en Chromium desde documento inyectado con almacenamiento local simulado: sin errores de ejecución.
- Inicialización del hospital: 20 zombis (2 por sala/cafetería y 8 en hall), todas las posiciones válidas.
- Seis ambientes accesibles por el pasillo, sin atravesar paredes ni objetos.
- Los 30 puntos de botín se pueden alcanzar desde suelo transitable.
- La única tirada del 25% se dispara después de eliminar ambos zombis iniciales; no antes.
- Arbitraje simulado: un objeto del hospital puede adjudicarse a una única solicitud simultánea; un equipo da tres materiales una sola vez tras dos golpes.
- El visitante conserva su modo hospital, posición e inventario al aplicar un snapshot del anfitrión.
- Simulación remota: los zombis del hospital avanzan hacia un visitante aunque el anfitrión esté fuera.

Pendiente: prueba de WebSocket real alojado en Render y uso prolongado entre Android/iPhone.
