import { Menu, nativeImage, Tray } from "electron";
import { join } from "node:path";

/**
 * The tray (Windows notification area / Mac menu bar) icon. Click: show the
 * app. Right-click: the counter's quick actions.
 */

export type TrayActions = {
  show(): void;
  newRepair(): void;
  diagnose(): void;
  pos(): void;
  openDrawer(): void;
  settings(): void;
  quit(): void;
};

export function createTray(assetsDir: string, actions: TrayActions, state: { drawerReady: boolean }): Tray {
  const file = process.platform === "win32" ? "tray.ico" : "tray.png";
  const tray = new Tray(nativeImage.createFromPath(join(assetsDir, file)));
  tray.setToolTip("Repairs helper");
  tray.on("click", actions.show);
  updateTray(tray, actions, state);
  return tray;
}

export function updateTray(tray: Tray, actions: TrayActions, state: { drawerReady: boolean }): void {
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Open Repairs helper", click: actions.show },
      { type: "separator" },
      { label: "New repair", click: actions.newRepair },
      { label: "Diagnose a phone", click: actions.diagnose },
      { label: "Open POS", click: actions.pos },
      ...(state.drawerReady ? [{ label: "Open cash drawer", click: actions.openDrawer }] : []),
      { type: "separator" },
      { label: "Settings", click: actions.settings },
      { label: "Quit Repairs helper", click: actions.quit },
    ]),
  );
}
