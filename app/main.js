const { app, BrowserWindow, ipcMain, screen, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

const MIN_W = 260, MIN_H = 150;
let win = null, overlay = null, grab = null, fog = null, fogTimer = null;
let lockRect = null, through = false, ticks = 0, timer = null;

// Keep drawing when another window (a fullscreen game, say) covers the screen.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

// Locked: clicks pass through everywhere except the Unlock button. The cursor is polled
// rather than using setIgnoreMouseEvents' forward option, which installs a global mouse hook.
function setThrough(on) {
  if (!overlay || on === through) return;
  through = on;
  overlay.setIgnoreMouseEvents(on);
}
function overlayTick() {
  if (!overlay) return;
  if (++ticks % 20 === 0) {       // every 2 s: games can put themselves above other topmost windows
    overlay.setAlwaysOnTop(true, 'screen-saver');
    overlay.moveTop();
  }
  if (!lockRect) return setThrough(false);
  const p = screen.getCursorScreenPoint(), b = overlay.getBounds(), r = lockRect;
  const x = p.x - b.x, y = p.y - b.y;
  setThrough(!(x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height));
}

const boundsFile = () => path.join(app.getPath('userData'), 'overlay-bounds.json');

function overlayBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const def = { width: 400, height: 300, x: wa.x + wa.width - 424, y: wa.y + 24 };
  try {
    const b = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    if (![b.x, b.y, b.width, b.height].every(Number.isFinite)) return def;
    // Only reuse the saved spot if its toolbar is still on a connected screen.
    const cx = b.x + b.width / 2, cy = b.y + 14;
    const ok = screen.getAllDisplays().some(({ workArea: a }) =>
      cx >= a.x && cx < a.x + a.width && cy >= a.y && cy < a.y + a.height);
    return ok ? { x: b.x, y: b.y, width: Math.max(MIN_W, b.width), height: Math.max(MIN_H, b.height) } : def;
  } catch { return def; }
}

function saveBounds() {
  if (!overlay) return;
  try { fs.writeFileSync(boundsFile(), JSON.stringify(overlay.getBounds())); } catch (e) { console.error(e); }
}

app.whenReady().then(() => {
  // Grant microphone access automatically; never prompt.
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media'));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'media');

  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 820, minHeight: 600,
    title: 'Voice Trainer',
    backgroundColor: '#14121a',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') }
  });
  win.removeMenu();

  // The page opens the overlay with window.open so it can draw into it directly.
  win.webContents.setWindowOpenHandler(({ frameName }) => frameName === 'fog' ? {
    // Vision penalty: covers the whole screen the cursor is on (where the game is), never takes clicks or focus.
    action: 'allow',
    overrideBrowserWindowOptions: {
      ...screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds,
      title: 'Voice Trainer fog',
      frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
      resizable: false, movable: false, maximizable: false, minimizable: false, fullscreenable: false,
      alwaysOnTop: true, skipTaskbar: true, focusable: false
    }
  } : frameName !== 'overlay' ? { action: 'deny' } : {
    action: 'allow',
    overrideBrowserWindowOptions: {
      ...overlayBounds(),
      minWidth: MIN_W, minHeight: MIN_H,
      title: 'Voice Trainer overlay',
      frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
      resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
      alwaysOnTop: true, skipTaskbar: true,
      focusable: false            // clicking it never takes focus from the app underneath
    }
  });
  win.webContents.on('did-create-window', (w, { frameName }) => {
    if (frameName === 'fog') {
      fog = w;
      // Windows trims new windows to the work area; cover the taskbar strip too.
      w.setBounds(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).bounds);
      w.setIgnoreMouseEvents(true);
      w.setAlwaysOnTop(true, 'screen-saver');
      clearInterval(fogTimer);
      fogTimer = setInterval(() => {          // games can put themselves above other topmost windows
        if (!fog || fog.isDestroyed()) return;
        fog.setAlwaysOnTop(true, 'screen-saver'); fog.moveTop();
        if (overlay && !overlay.isDestroyed()) overlay.moveTop();   // keep the overlay above the fog
      }, 2000);
      w.on('closed', () => { clearInterval(fogTimer); fog = null; });
      return;
    }
    overlay = w;
    w.setAlwaysOnTop(true, 'screen-saver');
    lockRect = null; through = false; ticks = 0;
    timer = setInterval(overlayTick, 100);
    w.on('closed', () => {
      clearInterval(timer);
      overlay = null; grab = null;
      if (win && !win.isDestroyed()) {
        win.webContents.send('overlay-closed');
        if (win.isMinimized()) win.restore();
        win.focus();
      }
    });
    win.minimize();
  });
  win.on('closed', () => { win = null; if (overlay) overlay.destroy(); if (fog) fog.destroy(); });

  win.loadFile(path.join(__dirname, 'index.html'));
  setupUpdates();
});

// ---- Updates from GitHub Releases (installed copies only) ----
let updState = { state: 'none' };
function updStatus(s) {
  updState = s;
  if (win && !win.isDestroyed()) win.webContents.send('update-status', s);
}
function setupUpdates() {
  if (!app.isPackaged) return updStatus({ state: 'dev' });
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;      // a downloaded update also installs on a normal quit
  autoUpdater.on('checking-for-update', () => updStatus({ state: 'checking' }));
  autoUpdater.on('update-available', (i) => updStatus({ state: 'downloading', version: i.version, pct: 0 }));
  autoUpdater.on('download-progress', (p) => updStatus({ state: 'downloading', version: updState.version, pct: Math.round(p.percent) }));
  autoUpdater.on('update-not-available', () => updStatus({ state: 'current' }));
  autoUpdater.on('update-downloaded', (i) => updStatus({ state: 'ready', version: i.version }));
  autoUpdater.on('error', (e) => updStatus({ state: 'error', message: String((e && e.message) || e).split('\n')[0].slice(0, 200) }));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 3000);
  setInterval(check, 4 * 3600 * 1000);
}
ipcMain.handle('update-get', () => ({ version: app.getVersion(), ...updState }));
ipcMain.on('update-check', () => { if (app.isPackaged && updState.state !== 'downloading') autoUpdater.checkForUpdates().catch(() => {}); });
ipcMain.on('update-install', () => { if (updState.state === 'ready') autoUpdater.quitAndInstall(true, true); });

ipcMain.on('overlay-close', () => { if (overlay) overlay.close(); });
ipcMain.on('app-quit', () => app.quit());
ipcMain.on('overlay-lock', (e, rect) => { lockRect = rect; overlayTick(); });
ipcMain.on('overlay-grab', (e, mode) => {
  if (overlay) grab = { mode, p: screen.getCursorScreenPoint(), b: overlay.getBounds() };
});
ipcMain.on('overlay-grab-move', () => {
  if (!overlay || !grab) return;
  const p = screen.getCursorScreenPoint(), b = grab.b, dx = p.x - grab.p.x, dy = p.y - grab.p.y;
  overlay.setBounds(grab.mode === 'size'
    ? { x: b.x, y: b.y, width: Math.max(MIN_W, b.width + dx), height: Math.max(MIN_H, b.height + dy) }
    : { x: b.x + dx, y: b.y + dy, width: b.width, height: b.height });
});
ipcMain.on('overlay-grab-end', () => { if (grab) { grab = null; saveBounds(); } });

app.on('window-all-closed', () => app.quit());
