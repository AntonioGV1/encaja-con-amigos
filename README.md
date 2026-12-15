# Encaja

Rompecabezas online hecho con [Astro](https://astro.build).

## Probar en tu computadora

Necesitas Node.js 22 o más nuevo.

    npm install
    npm run dev

## Publicar en Vercel

Importa este repositorio en Vercel. Detecta Astro solo, no hay que configurar nada.

## Jugar en línea

Pulsa **Jugar con amigos** y comparte el enlace. Entran hasta 3 personas. Usa [PeerJS](https://peerjs.com): los jugadores se conectan directo entre sí y el servidor público de PeerJS solo los presenta. Quien crea la sala debe dejar la página abierta. Solo esa persona cambia la foto o reinicia.

## Estructura

- `src/pages/index.astro`: la página
- `src/layouts/Base.astro`: cabecera HTML y fuentes
- `src/components/`: título, controles y tablero
- `src/scripts/juego.js`: la lógica del rompecabezas
- `src/scripts/online.js`: las salas para jugar entre varios
- `src/scripts/fotos.js`: la lista de fotos
- `src/styles/global.css`: colores y estilos
- `public/fotos/`: las imágenes
