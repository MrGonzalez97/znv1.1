# Zombie-nvenidos v0.93 — actualización del 27 de noviembre de 2026

- Creativo: se quitaron las llaves del auto (ID 27) y portón de garaje (ID 28) entregadas automáticamente, incluso de partidas creativas guardadas al migrar. El portón puede destrabarse sin la llave en Creativo. Supervivencia conserva las llaves y sus mecánicas.
- Audios de zombis reemplazados por los cuatro nuevos archivos: `zombieHurt` cuando recibe golpes, `lunge` cuando lanza ataques, `zombieWalk` cuando deambula, y `zombieChase` cuando persigue.
- El reproductor prioriza los MP3 nuevos sobre efectos antiguos incrustados.
- Se mantiene el límite de voces cercanas: 1 zombi = 1, 2 zombis = 2, 3 o más = 3 voces máximo.
- MP3 optimizados a mono 24 kHz y 64 kb/s (compresión perceptual con pérdidas).

Para Render: subir **el contenido** de esta carpeta al repositorio y utilizar `npm start` o el comando configurado actualmente. Los audios externos requieren que `audio/` se publique junto a `index.html`.
