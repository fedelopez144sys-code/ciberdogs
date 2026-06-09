# CYBERDOGS://3D

Shooter 3D top-down inspirado en **Cyberdogs** (MS-DOS, 1994): sos un perro
mercenario ciborg que acepta contratos corporativos, liquida robots de
seguridad, junta créditos y compra fierros entre misiones. Estética CRT
fósforo con scanlines, modelos low-poly de cajas y SFX sintetizados estilo
SoundBlaster — todo sin assets externos.

## Cómo jugar

Necesita un servidor local (usa módulos ES) e internet (Three.js y fuentes por CDN):

```
cd cyberdogs3d
python -m http.server 8000
```

Abrí <http://localhost:8000> en el navegador.

> Truco de debug: `http://localhost:8000/?autostart` salta directo a la misión 1.

## Controles

| Tecla | Acción |
|---|---|
| `W A S D` | moverse |
| Mouse | apuntar |
| Click izquierdo | disparar (mantener para automático) |
| `1`–`4` | cambiar arma |
| `Shift` | correr |
| `Esc` | pausa |
| `↑ ↓ Enter` | navegar menús / comprar |
| `Espacio` | iniciar misión (desde la tienda) |

## Estructura

- `index.html` — HUD, menús, tienda y capa CRT (scanlines, vignette, flicker)
- `js/config.js` — armas, enemigos y las 4 misiones de la campaña
- `js/level.js` — generación procedural (salas + pasillos), muros instanciados, colisión por grilla
- `js/entities.js` — modelos low-poly (perro, robots), balas, partículas, pickups, pad de extracción
- `js/audio.js` — SFX sintetizados con WebAudio
- `js/main.js` — loop de juego, IA, máquina de estados, tienda

## Gameplay

Cada contrato genera un mapa procedural nuevo. El objetivo: **eliminar todos
los robots** (drones kamikaze, walkers y brutes pesados) y llegar al **pad de
extracción verde**. Los robots sueltan créditos, munición y botiquines; las
fichas de crédito verdes son el botín de la misión. Entre contratos, el
armero clandestino vende subfusil, escopeta y cañón de plasma (con daño en
área). La campaña son 4 contratos de dificultad creciente.
