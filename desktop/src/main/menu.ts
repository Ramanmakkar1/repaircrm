import { app, Menu, type MenuItemConstructorOptions } from "electron";

/**
 * The app menu (File / Edit / View / Go / Window / Help). On Windows it sits
 * in the window's menu bar, hidden until Alt is pressed, but its shortcuts
 * work all the time; on a Mac it is the menu bar.
 *
 * Shortcuts avoid the web app's own (Ctrl+K search, Ctrl+Enter send) and the
 * ones a browser user expects keep their meaning (Ctrl+P print, Ctrl+R / F5
 * reload, Alt+Left back, Ctrl+= zoom).
 */

export type MenuActions = {
  newRepair(): void;
  pos(): void;
  counter(): void;
  diagnose(): void;
  print(): void;
  openDrawer(): void;
  settings(): void;
  back(): void;
  forward(): void;
  reload(): void;
  hardReload(): void;
  zoom(delta: number | "reset"): void;
  checkForUpdates(): void;
  installUpdate(): void;
  openHelp(): void;
  reportProblem(): void;
  openLogs(): void;
  about(): void;
  quit(): void;
};

export type MenuState = { drawerReady: boolean; updateReady: boolean; devTools: boolean };

export function buildMenu(a: MenuActions, state: MenuState): Menu {
  const mac = process.platform === "darwin";
  const template: MenuItemConstructorOptions[] = [];

  if (mac) {
    template.push({
      label: app.name,
      submenu: [
        { label: "About Repairs helper", click: a.about },
        { label: "Check for updates…", click: a.checkForUpdates },
        { type: "separator" },
        { label: "Settings…", accelerator: "Cmd+,", click: a.settings },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { label: "Quit Repairs helper", accelerator: "Cmd+Q", click: a.quit },
      ],
    });
  }

  template.push({
    label: "&File",
    submenu: [
      { label: "New repair", accelerator: "CmdOrCtrl+N", click: a.newRepair },
      { label: "Open POS", accelerator: "CmdOrCtrl+Shift+P", click: a.pos },
      { label: "Diagnose a phone", accelerator: "CmdOrCtrl+Shift+D", click: a.diagnose },
      { type: "separator" },
      { label: "Print…", accelerator: "CmdOrCtrl+P", click: a.print },
      { label: "Open cash drawer", accelerator: "CmdOrCtrl+Shift+O", enabled: state.drawerReady, click: a.openDrawer },
      ...(mac
        ? []
        : ([
            { type: "separator" },
            { label: "Settings", accelerator: "Ctrl+,", click: a.settings },
            { type: "separator" },
            { label: "Quit", accelerator: "Ctrl+Q", click: a.quit },
          ] satisfies MenuItemConstructorOptions[])),
    ],
  });

  template.push({
    label: "&Edit",
    submenu: [
      { role: "undo" },
      { role: "redo" },
      { type: "separator" },
      { role: "cut" },
      { role: "copy" },
      { role: "paste" },
      { role: "pasteAndMatchStyle" },
      { role: "selectAll" },
    ],
  });

  template.push({
    label: "&View",
    submenu: [
      { label: "Reload", accelerator: "CmdOrCtrl+R", click: a.reload },
      { label: "Reload (F5)", accelerator: "F5", click: a.reload, visible: false },
      { label: "Force reload", accelerator: "CmdOrCtrl+Shift+R", click: a.hardReload },
      { type: "separator" },
      { label: "Zoom in", accelerator: "CmdOrCtrl+=", click: () => a.zoom(0.1) },
      { label: "Zoom in (+)", accelerator: "CmdOrCtrl+Plus", click: () => a.zoom(0.1), visible: false },
      { label: "Zoom out", accelerator: "CmdOrCtrl+-", click: () => a.zoom(-0.1) },
      { label: "Actual size", accelerator: "CmdOrCtrl+0", click: () => a.zoom("reset") },
      { type: "separator" },
      { role: "togglefullscreen" },
      ...(state.devTools ? ([{ type: "separator" }, { role: "toggleDevTools" }] satisfies MenuItemConstructorOptions[]) : []),
    ],
  });

  template.push({
    label: "&Go",
    submenu: [
      { label: "Back", accelerator: mac ? "Cmd+[" : "Alt+Left", click: a.back },
      { label: "Forward", accelerator: mac ? "Cmd+]" : "Alt+Right", click: a.forward },
      { type: "separator" },
      { label: "Counter", accelerator: mac ? "Cmd+Shift+H" : "Alt+Home", click: a.counter },
      { label: "New repair", click: a.newRepair },
      { label: "POS", click: a.pos },
    ],
  });

  template.push({
    label: "&Window",
    submenu: [{ role: "minimize" }, ...(mac ? ([{ role: "zoom" }, { type: "separator" }, { role: "front" }] satisfies MenuItemConstructorOptions[]) : [{ role: "close" } as const])],
  });

  template.push({
    label: "&Help",
    submenu: [
      { label: "Repairs helper guides", click: a.openHelp },
      { label: "Report a problem", click: a.reportProblem },
      { type: "separator" },
      state.updateReady ? { label: "Restart to update", click: a.installUpdate } : { label: "Check for updates…", click: a.checkForUpdates },
      { label: "Open log folder", click: a.openLogs },
      ...(mac ? [] : ([{ type: "separator" }, { label: "About Repairs helper", click: a.about }] satisfies MenuItemConstructorOptions[])),
    ],
  });

  return Menu.buildFromTemplate(template);
}
