# Zombie-nvenidos v0.97 — versión sincronizada

El archivo `index.html` de este paquete es idéntico, byte por byte, al HTML local entregado por separado. Los 24 MP3 están incrustados en el HTML y no dependen de rutas de audio ni de caché del navegador. Se conservan los archivos de la carpeta `audio/` como respaldo, aunque esta versión carga los mismos sonidos que la local.

## Publicación en GitHub / Render

1. Descomprimí el ZIP y subí **todo su contenido**, en la raíz del mismo repositorio que utiliza Render, reemplazando los archivos antiguos.
2. Verificá que Render esté desplegando la rama y el repositorio correctos. Mantené `npm start` como comando de inicio.
3. Esperá a que Render indique despliegue completado. Actualizá la página con Ctrl+F5. Si usás la app instalada, cerrala y volvé a abrirla; si persiste una versión antigua, borrá los datos del sitio o reinstalá la app.
4. El título del navegador debe indicar **v0.97**. Si aparece 0.93/0.94, estás viendo una publicación o caché antigua.

## Comprobación de equivalencia

Los archivos entregados `Zombie-nvenidos_v0.97_Local.html` e `index.html` tienen el mismo SHA-256:

`a9c4bc21413a64b5792276edf9258f9e261b7a32efed4e3e3b1648aa3b420269`

**Nota:** el modo cooperativo requiere el servidor Node.js / WebSocket; un HTML abierto con doble clic solo permite juego individual local. No se ha probado una partida de navegador real ni se ha desplegado automáticamente en Render.
