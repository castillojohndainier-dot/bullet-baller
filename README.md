# Bullet Baller — Arcade Edition

## Features
- Endless basketball shooting; no timer.
- Mouse and touchscreen drag-to-shoot controls.
- Score, best score, made shots, and shots taken.
- Personal best saved in browser local storage.
- Play, pause/resume, new game, and high-score controls.
- Neon arcade court, ball trail, scoring particles, rim glow, animated net after a made basket, and ball rotation.
- Automatic ball return after a made basket or missed shot.
- PWA manifest, install icons, and service worker for offline caching.

## Run in VS Code
1. Extract the ZIP.
2. Open the extracted folder in VS Code.
3. Install the Live Server extension if needed.
4. Right-click `index.html` and choose **Open with Live Server**.

## Install
For PWA installation, use `localhost` or deploy the folder to an HTTPS host. Open the game once while online so the service worker can cache its files. Then use the browser's **Install app** option when available.

## Controls
- Press **Play Now** to start.
- Drag the ball backward and release toward the hoop.
- Use **Pause** to pause/resume, **New Game** to reset the current run, and **High Score** to view your personal best.

The game is a 2D Canvas simulation; ball and rim behavior are approximated rather than full 3D physics. Best score is stored locally on the current device/browser.
