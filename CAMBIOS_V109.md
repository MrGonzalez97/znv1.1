# Zombie-nvenidos v1.09 — Cambios

- Entrada en vehículos con E priorizada frente a la interacción agrícola cuando el vehículo está al alcance y disponible.
- Animación de muerte animal prolongada; permanece en el suelo antes de desaparecer.
- Interiores: iconos de muebles renovados, puerta interior con indicador de resistencia, ocultación de restos gráficos del avatar exterior.
- Depósito: pulsación corta de E abre el mueble, mantener E >= 0,3 s permite guardar un objeto de la mano en el armario cercano.
- Muebles del depósito: ambos contienen hoz, hacha, regadera y encendedor, incluidos en nuevas partidas. La revisión de inventarios existentes intenta completar herramientas que no estuvieran presentes, sin reponer muebles vaciados.
- Zombis dañan vehículos ruidosos próximos hasta una tasa acumulada de 1 punto por segundo; al llegar a cero comienza incendio.
- Los incendios de objetos no vehiculares se prolongan; el fuego próximo resta 1 HP por segundo al jugador.
- Versiones HTML local y Render usan el mismo HTML; se actualiza PWA, manifest y caché a 1.09.

## Limitaciones de validación
Las pruebas de sintaxis e integridad no sustituyen una partida real en navegador, especialmente en cooperativo. Se recomienda comprobar con anfitrión e invitado.
