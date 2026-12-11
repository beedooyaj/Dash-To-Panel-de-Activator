/*
 * Dash-To-Panel (de)activator GNOME Shell Extension
 *
 * Based on Top Panel Logo GNOME Shell Extension.
 * Original author: jmpegi <jmpegi@protonmail.com>
 * Original copyright: Copyright (C) 2025-2026 jmpegi
 *
 * Modified and maintained by beedooyaj, 2026.
 *
 * This file is part of Dash-To-Panel (de)activator.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 * See the GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import St from "gi://St";
import { Extension } from "resource:///org/gnome/shell/extensions/extension.js";
import * as Main from "resource:///org/gnome/shell/ui/main.js";
import * as PanelMenu from "resource:///org/gnome/shell/ui/panelMenu.js";
import Gio from "gi://Gio";
import GLib from "gi://GLib";
import Meta from "gi://Meta";
import Clutter from "gi://Clutter";
import * as PopupMenu from "resource:///org/gnome/shell/ui/popupMenu.js";
import { ExtensionState } from
  "resource:///org/gnome/shell/misc/extensionUtils.js";

const DTP_UUID = "dash-to-panel@jderose9.github.com";
const DOCK_UUID = "ubuntu-dock@ubuntu.com";

// How long a switch interrupted by a reload of this extension may be resumed.
const SWITCH_RESUME_WINDOW_MS = 20000;

// Longest wait for GNOME Shell to finish recording a disabled extension.
const SETTLE_TIMEOUT_MS = 2000;

// Protect the time Ubuntu Dock needs to run before it may be stopped again (1.5 s): note when it starts, then defer a switch asked during this period and ignore further ones
const DOCK_MIN_UPTIME_MS = 1500;

// Shown when the dock being replaced fails to stop and stays in error until the next login
const SOURCE_IN_ERROR_MESSAGE =
  "The dock being replaced could not be stopped and is in an error state, so the other dock was not started. Log out and back in to get a working dock, then try again.";

// Delay before the context menu closes by itself when it is not hovered.
const MENU_AUTO_CLOSE_MS = 5000;

// Fixed image shown in place of the icon during a dock switch: the nine dots of the default icon
const SWITCH_IMAGE_HOLD_MS = 600; // Kept after the switch, counting only the time the Shell runs
const SWITCH_IMAGE_EXTRA_TO_DTP_MS = 200; // Added when switching to Dash to Panel, whose panel shows up later
const SWITCH_IMAGE_TICK_MS = 50;
const SWITCH_IMAGE_DOT_RADIUS = 1.3; // On the 16 x 16 grid of the default icon
const SWITCH_IMAGE_DOT_X = [3.99, 7.99, 11.99];
const SWITCH_IMAGE_DOT_Y = [4, 8, 12];
// Hues 0, 0, 14, 36, 50, 56, 60, 70, 120 at 85 % saturation and 48 % lightness
const SWITCH_IMAGE_COLORS = [
  "#e21212", "#e21212", "#e24312", "#e28f12", "#e2c012",
  "#e2d512", "#e2e212", "#c0e212", "#12e212",
];

// Values of the 'left-click-action' setting, in the order of prefs.js and the schema
const ACTION_NO_ICON = 0;
const ACTION_DO_NOTHING = 1;
const ACTION_SHOW_OVERVIEW = 2;
const ACTION_SHOW_APPS_GRID = 3;
const ACTION_HIDE_WINDOWS = 4;
const ACTION_SYSTEM_MONITOR = 5;
const ACTION_LAUNCH_APP = 6;
const ACTION_CUSTOM_COMMAND = 7;
const ACTION_OPEN_WEBSITE = 8;
const ACTION_OPEN_FOLDER = 9;

function isInactiveState(state) {
  return (
    state === ExtensionState.INACTIVE ||
    state === ExtensionState.INITIALIZED
  );
}

// Main extension class
export default class TopPanelLogoExtension extends Extension {
  // Updates the icon's path, size and padding
  _updateIcon() {
    const iconPath = this._settings.get_string("icon-path");
    const iconSize = this._settings.get_int("icon-size");
    const horizontalPadding = this._settings.get_int("horizontal-padding");

    this._panelButton.remove_all_children();

    // If empty, use bundled default, otherwise use user's path
    const finalIconPath =
      iconPath === "" || iconPath === "/"
        ? this.path + "/adwaita-view-app-grid-symbolic.svg"
        : iconPath;

    let icon = null;
    try {
      const iconFile = Gio.File.new_for_path(finalIconPath);

      if (iconFile.query_exists(null)) {
        // If the file exists, check if it's a valid image or icon
        const mimeType = iconFile
          .query_info(
            "standard::content-type",
            Gio.FileQueryInfoFlags.FOLLOW_SYMLINKS,
            null,
          )
          .get_content_type();

        if (
          // If the mime type is valid, create the icon
          mimeType.startsWith("image/") ||
          mimeType === "application/x-ico" ||
          mimeType === "application/ico"
        ) {
          icon = new St.Icon({
            gicon: new Gio.FileIcon({ file: iconFile }),
            icon_size: iconSize,
            style_class: "system-status-icon",
            style: `padding: 0 ${horizontalPadding}px;`,
          });
        }
      }

      if (!icon) {
        // If the icon was not created, create fallback icon
        console.log("Icon file not found or invalid: " + finalIconPath);
        icon = new St.Icon({
          gicon: new Gio.ThemedIcon({ name: "image-x-generic" }),
          icon_size: iconSize,
          style_class: "system-status-icon",
          style: `padding: 0 ${horizontalPadding}px;`,
        });
      }
    } catch (e) {
      // If any errors, create error fallback icon
      console.log("Error loading icon: " + e.message);
      icon = new St.Icon({
        gicon: new Gio.ThemedIcon({ name: "image-missing" }),
        icon_size: iconSize,
        style_class: "system-status-icon",
        style: `padding: 0 ${horizontalPadding}px;`,
      });
    }

    if (icon) {
      this._panelButton.add_child(icon);
    }
  }

  // Updates the button's position and order
  _updatePosition() {
    const iconPosition = this._settings.get_string("icon-position");
    const iconOrder = this._settings.get_int("icon-order");

    if (!this._panelButton) return;

    // Get the target container
    const targetContainer =
      iconPosition === "center"
        ? Main.panel._centerBox
        : iconPosition === "right"
          ? Main.panel._rightBox
          : Main.panel._leftBox;

    // A PanelMenu.Button lives inside its own container (St.Bin): it is the
    // container that sits in the panel box, and the Shell registers the
    // button's menu (outside click, Escape) only through addToStatusArea().
    const container = this._panelButton.container;
    const currentParent = container.get_parent();

    // Initial add, through the Shell so the menu is registered
    if (!Main.panel.statusArea[this.uuid]) {
      Main.panel.addToStatusArea(
        this.uuid,
        this._panelButton,
        iconOrder,
        iconPosition,
      );
      return;
    }

    // If already in correct box, check order
    if (currentParent === targetContainer) {
      const currentIndex = targetContainer
        .get_children()
        .indexOf(container);
      if (currentIndex !== iconOrder) {
        targetContainer.set_child_at_index(container, iconOrder);
      }
      return;
    }

    // Else, move the container to the correct box
    currentParent?.remove_child(container);
    targetContainer.insert_child_at_index(container, iconOrder);
  }

  // Updates the button's background color or transparency
  _updateBackground() {
    if (!this._panelButton) return;

    const mode = this._settings.get_string("background-mode");
    const color = this._settings.get_string("background-color");
    const opacity = this._settings.get_int("background-opacity");

    if (mode === "custom" && color && /^#[0-9A-Fa-f]{6}$/.test(color)) {
      const alpha = Math.max(0, Math.min(opacity, 100)) / 100.0;
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      const rgba = `rgba(${r}, ${g}, ${b}, ${alpha})`;
      this._panelButton.set_style(`background-color: ${rgba};`);
    } else {
      this._panelButton.set_style("background-color: transparent;");
    }
  }

  // Called when extension is enabled by the user
  enable() {
    // GNOME Shell may disable and then re-enable this extension while it
    // disables another one (see disable()): resume a switch interrupted so.
    const suspendedSwitch = this._suspendedDockSwitch ?? null;
    this._suspendedDockSwitch = null;

    this._dockSwitch = null;
    this._extensionStateChangedId = null;
    this._dockSwitchTimeoutId = null;
    this._dockSwitchGeneration = 0;
    this._dockActiveSince = null;
    this._deferredToggleId = null;
    this._switchImage = null;
    this._switchImageTimerId = null;
    this._settings = this.getSettings();
    this._extensionStateChangedId =
      Main.extensionManager.connect(
        "extension-state-changed",
        (_manager, extension) => {
          if (extension.uuid !== DTP_UUID &&
              extension.uuid !== DOCK_UUID)
            return;

          if (extension.uuid === DOCK_UUID) {
            this._dockActiveSince =
              extension.state === ExtensionState.ACTIVE ? Date.now() : null;
          }

          this._advanceDockSwitch();
        }
      );

    // Remember last click time for preventing rapid succesive clicks
    this._lastClickTimestamp = 0;
    this._menuAutoCloseId = null;

    // Windows minimized by the "Hide Visible Windows" action, per workspace
    this._desktopHiddenWindows = {};

    // Create button
    this._panelButton = new PanelMenu.Button(0.0, this.metadata.name);

    // Create the dock toggle information menu.
    const language = GLib.get_language_names()[0] ?? "en";

    const menuLabel = language.toLowerCase().startsWith("fr")
      ? "Bascule entre Dash-to-Panel et le Ubuntu Dock d'origine"
      : "Toggles between Dash-to-Panel and the original Ubuntu Dock";

    const switchItem = new PopupMenu.PopupMenuItem(menuLabel);

    switchItem.connect("activate", () => {
      this._toggleDock();
    });

    this._panelButton.menu.addMenuItem(switchItem);

    // Close the menu by itself after a few seconds, unless the pointer is on it.
    this._panelButton.menu.connect("open-state-changed", (_menu, open) => {
      if (open)
        this._startMenuAutoClose();
      else
        this._clearMenuAutoClose();
    });

    switchItem.connect("notify::hover", () => {
      if (!this._panelButton?.menu.isOpen)
        return;

      if (switchItem.hover)
        this._clearMenuAutoClose();
      else
        this._startMenuAutoClose();
    });

    // Create icon and add it to button
    this._updateIcon();

    // Add button to panel
    this._updatePosition();

    // Apply background color / transparency
    this._updateBackground();

    // Hide the icon when the "No icon" option is chosen
    this._updateVisibility();

    // Watch for relevant settings changes and update icon when needed
    this._settingsChangedHandlers = [
      this._settings.connect("changed::toggle-request", () => this._toggleDock()),
      this._settings.connect("changed::icon-path", () => this._updateIcon()),
      this._settings.connect("changed::icon-size", () => this._updateIcon()),
      this._settings.connect("changed::horizontal-padding", () =>
        this._updateIcon(),
      ),
      this._settings.connect("changed::icon-position", () =>
        this._updatePosition(),
      ),
      this._settings.connect("changed::icon-order", () =>
        this._updatePosition(),
      ),
      this._settings.connect("changed::background-mode", () =>
        this._updateBackground(),
      ),
      this._settings.connect("changed::background-color", () =>
        this._updateBackground(),
      ),
      this._settings.connect("changed::background-opacity", () =>
        this._updateBackground(),
      ),
      this._settings.connect("changed::left-click-action", () =>
        this._updateVisibility(),
      ),
    ];

    // Handle mouse click events (left/right click)
    this._buttonPressHandler = this._panelButton.connect_after(
      "button-press-event",
      (_actor, event) => {
        const button = event.get_button();

        if (button === Clutter.BUTTON_PRIMARY) {
          this._panelButton.menu.close();
          this._handleClickAction();
        }

        // PanelMenu.Button handles menu toggling in its vfunc_event().
        // Do not toggle the menu a second time here.
        return Clutter.EVENT_STOP;
      }
    );

    // Handle touchscreen taps as left clicks
    this._touchHandler = this._panelButton.connect(
      "touch-event",
      (_actor, event) => {
        if (event.type() === Clutter.EventType.TOUCH_END) {
          this._handleClickAction();

          return Clutter.EVENT_STOP;
        }

        return Clutter.EVENT_PROPAGATE;
      },
    );

    if (
      suspendedSwitch &&
      Date.now() - suspendedSwitch.suspendedAt < SWITCH_RESUME_WINDOW_MS
    ) {
      console.log(
        "[Dock Toggle] Resuming the switch interrupted by an extension reload."
      );

      this._dockSwitch = {
        fromUuid: suspendedSwitch.fromUuid,
        toUuid: suspendedSwitch.toUuid,
        phase: suspendedSwitch.phase,
      };

      this._startDockSwitchTimeout(this._dockSwitch.phase);
      this._showSwitchImage();
    }
  }

  // Start switching between Dash-to-Panel and Ubuntu Dock
  _toggleDock() {
    console.log("[Dock Toggle] Toggle requested.");
    if (this._dockSwitch) {
      console.log(
        "[Dock Toggle] A switch is already in progress."
      );
      return;
    }

    const manager = Main.extensionManager;
    const dtp = manager.lookup(DTP_UUID);
    const dock = manager.lookup(DOCK_UUID);

    if (!dtp || !dock) {
      Main.notify(
        "Dash-To-Panel (de)activator",
        "A required dock extension is not installed."
      );
      this._clearSwitchImage();
      return;
    }

    const transitionalStates = [
      ExtensionState.ACTIVATING,
      ExtensionState.DEACTIVATING
    ];

    if (
      transitionalStates.includes(dtp.state) ||
      transitionalStates.includes(dock.state)
    ) {
      Main.notify(
        "Dash-To-Panel (de)activator",
        "A dock is already transitioning."
      );
      this._clearSwitchImage();
      return;
    }

    let fromUuid;
    let toUuid;

    if (
      dtp.state === ExtensionState.ACTIVE &&
      isInactiveState(dock.state)
    ) {
      fromUuid = DTP_UUID;
      toUuid = DOCK_UUID;
    } else if (
      dock.state === ExtensionState.ACTIVE &&
      isInactiveState(dtp.state)
    ) {
      fromUuid = DOCK_UUID;
      toUuid = DTP_UUID;
    } else {
      const details =
        `Inconsistent dock states: Dash-to-Panel=${dtp.state}, Ubuntu Dock=${dock.state}.`;
      console.error(`[Dock Toggle] ${details}`);

      const inError =
        dtp.state === ExtensionState.ERROR ||
        dock.state === ExtensionState.ERROR;

      Main.notify(
        "Dash-To-Panel (de)activator",
        inError
          ? "A dock extension is in an error state. Log out and back in, then try again."
          : details
      );
      this._clearSwitchImage();
      return;
    }

    if (fromUuid === DOCK_UUID && this._dockActiveSince !== null) {
      const remaining =
        DOCK_MIN_UPTIME_MS - (Date.now() - this._dockActiveSince);

      if (remaining > 0) {
        if (this._deferredToggleId) {
          console.log(
            "[Dock Toggle] A deferred toggle is already waiting."
          );
          return;
        }

        console.log(
          `[Dock Toggle] Ubuntu Dock started ${DOCK_MIN_UPTIME_MS - remaining} ms ago: toggle deferred by ${remaining} ms.`
        );

        this._deferredToggleId = GLib.timeout_add(
          GLib.PRIORITY_DEFAULT,
          remaining,
          () => {
            this._deferredToggleId = null;
            this._toggleDock();
            return GLib.SOURCE_REMOVE;
          }
        );
        this._showSwitchImage();
        return;
      }
    }

    this._dockSwitch = {
      fromUuid,
      toUuid,
      phase: "disabling"
    };

    this._showSwitchImage();

    // Start monitoring the disable operation.
    this._startDockSwitchTimeout("disabling");

    console.log(
      `[Dock Toggle] Disabling ${fromUuid}.`
    );

    try {
      if (!manager.disableExtension(fromUuid)) {
        this._abortDockSwitch(
          `Could not disable ${fromUuid}.`
        );
      }
    } catch (error) {
      console.error(
        "[Dock Toggle] Disable request failed:",
        error
      );

      this._abortDockSwitch(error.message);
    }
  }

  // Start a timeout for the current dock switch phase
  _startDockSwitchTimeout(phase, timeout = 15000) {
    this._clearDockSwitchTimeout();

    const generation = this._dockSwitchGeneration;

    this._dockSwitchTimeoutId = GLib.timeout_add(
      GLib.PRIORITY_DEFAULT,
      timeout,
      () => {
        this._dockSwitchTimeoutId = null;

        if (
          !this._dockSwitch ||
          generation !== this._dockSwitchGeneration ||
          this._dockSwitch.phase !== phase
        ) {
          return GLib.SOURCE_REMOVE;
        }

        console.error(
          `[Dock Toggle] Timeout during phase: ${phase}.`
        );

        if (phase === "recovering") {
          // Re-evaluate the actual extension states.
          this._advanceDockSwitch();

          // If recovery is still blocked, stop safely.
          if (
            this._dockSwitch &&
            this._dockSwitch.phase === "recovering"
          ) {
            this._finishDockSwitch(
              "Recovery timed out. Please check the states of both docks."
            );
          }

          return GLib.SOURCE_REMOVE;
        }

        if (phase === "restoring") {
          this._finishDockSwitch(
            "Restoration timed out. The original dock may not be operational."
          );

          return GLib.SOURCE_REMOVE;
        }

        // Normal switching phases: initiate recovery.
        this._abortDockSwitch(
          `Dock switching timed out during ${phase}.`
        );

        return GLib.SOURCE_REMOVE;
      }
    );
  }

  // Clear the active dock switch timeout
  _clearDockSwitchTimeout() {
    if (this._dockSwitchTimeoutId !== null) {
      GLib.source_remove(this._dockSwitchTimeoutId);
      this._dockSwitchTimeoutId = null;
    }
  }

  // Finalize a dock switch and release its resources
  _finishDockSwitch(message, success = false) {
    if (!this._dockSwitch)
      return;

    this._clearDockSwitchTimeout();

    console.log(
      `[Dock Toggle] ${message}`
    );

    Main.notify(
      "Dash-To-Panel (de)activator",
      message
    );

    const toDtp = this._dockSwitch.toUuid === DTP_UUID;

    this._clearSettling(this._dockSwitch);
    this._dockSwitch = null;
    this._dockSwitchGeneration++;

    if (success)
      this._endSwitchImage(
        SWITCH_IMAGE_HOLD_MS + (toDtp ? SWITCH_IMAGE_EXTRA_TO_DTP_MS : 0)
      );
    else
      this._clearSwitchImage();
  }

  // Abort a failed switch and restore the original dock when safe
  _abortDockSwitch(message) {
    const pending = this._dockSwitch;

    if (!pending)
      return;

    console.error(
      `[Dock Toggle] Aborting switch: ${message}`
    );

    pending.errorMessage = message;
    this._clearSettling(pending);
    pending.phase = "recovering";
    this._startDockSwitchTimeout("recovering");

    const manager = Main.extensionManager;
    const source = manager.lookup(pending.fromUuid);
    const target = manager.lookup(pending.toUuid);

    if (!source || !target) {
      this._finishDockSwitch(
        "Switch failed. A required extension is unavailable."
      );
      return;
    }

    // Log both dock states before any recovery
    console.error(
      `[Dock Toggle] States when aborting: ${pending.fromUuid}=${source.state}, ${pending.toUuid}=${target.state}.`
    );

    // Never restore the original dock while the target may be active.
    if (target.state === ExtensionState.ACTIVE) {
      try {
        if (!manager.disableExtension(pending.toUuid)) {
          this._finishDockSwitch(
            "Switch failed. Could not disable the target dock."
          );
        }
      } catch (error) {
        console.error(
          "[Dock Toggle] Target disable failed:",
          error
        );

        this._finishDockSwitch(
          "Switch failed. Could not safely disable the target dock."
        );
      }

      return;
    }

    // Wait for an ongoing target transition.
    if (
      target.state === ExtensionState.ACTIVATING ||
      target.state === ExtensionState.DEACTIVATING
    )
      return;

    // An ERROR state does not guarantee that the target is safely stopped.
    if (target.state === ExtensionState.ERROR) {
      this._finishDockSwitch(
        "Switch failed. The target dock is in an error state; automatic recovery was stopped for safety."
      );
      return;
    }

    // The target is now confirmed inactive.
    if (isInactiveState(target.state)) {
      if (source.state === ExtensionState.ACTIVE) {
        this._finishDockSwitch(
          "Switch failed. The original dock is still active."
        );
        return;
      }

      // GNOME Shell never starts an extension in the ERROR state again until the next login
      if (source.state === ExtensionState.ERROR) {
        this._finishDockSwitch(SOURCE_IN_ERROR_MESSAGE);
        return;
      }

      if (isInactiveState(source.state)) {
        pending.phase = "restoring";
        this._startDockSwitchTimeout("restoring");

        try {
          if (!manager.enableExtension(pending.fromUuid)) {
            this._finishDockSwitch(
              "Switch failed. Could not restore the original dock."
            );
          }
        } catch (error) {
          console.error(
            "[Dock Toggle] Original dock restoration failed:",
            error
          );

          this._finishDockSwitch(
            "Switch failed. Could not restore the original dock."
          );
        }
      }
    }
  }

  // Prevent errors enabling Ubuntu Dock while the Shell reloads extensions.
  _enableExtensionOnce(manager, uuid) {
    const sessionEnabled = Main.sessionMode?.enabledExtensions ?? [];
    const disabled = global.settings.get_strv("disabled-extensions");

    if (
      !manager.lookup(uuid) ||
      !sessionEnabled.includes(uuid) ||
      !disabled.includes(uuid)
    ) {
      return manager.enableExtension(uuid);
    }

    global.settings.set_strv(
      "disabled-extensions",
      disabled.filter((item) => item !== uuid)
    );

    return true;
  }

  // Advance the dock switch when GNOME reports a state change
  _advanceDockSwitch() {
    const pending = this._dockSwitch;

    if (!pending)
      return;

    const manager = Main.extensionManager;
    const source = manager.lookup(pending.fromUuid);
    const target = manager.lookup(pending.toUuid);

    if (!source || !target) {
      this._abortDockSwitch(
        "A required dock extension is unavailable."
      );
      return;
    }

    // Recovery must be handled separately from normal switching.
    if (pending.phase === "recovering") {
      if (target.state === ExtensionState.ACTIVE ||
          target.state === ExtensionState.ACTIVATING ||
          target.state === ExtensionState.DEACTIVATING)
        return;

      if (target.state === ExtensionState.ERROR) {
        this._finishDockSwitch(
          "The target dock failed and recovery could not disable it."
        );
        return;
      }

      if (isInactiveState(target.state)) {
        if (source.state === ExtensionState.ACTIVE) {
          this._finishDockSwitch(
            "Switch failed. The original dock has been restored."
          );
          return;
        }

        if (source.state === ExtensionState.ERROR) {
          this._finishDockSwitch(SOURCE_IN_ERROR_MESSAGE);
          return;
        }

        if (isInactiveState(source.state)) {
          pending.phase = "restoring";
          this._startDockSwitchTimeout("restoring");


          try {
            if (!manager.enableExtension(pending.fromUuid)) {
              this._finishDockSwitch(
                "Switch failed. Could not restore the original dock."
              );
            }
          } catch (error) {
            console.error(
              "[Dock Toggle] Recovery failed:",
              error
            );

            this._finishDockSwitch(
              "Switch failed. Could not restore the original dock."
            );
          }
        }
      }

      return;
    }

    if (pending.phase === "restoring") {
      if (source.state === ExtensionState.ACTIVE) {
        this._finishDockSwitch(
          "Switch failed. The original dock has been restored."
        );
      } else if (source.state === ExtensionState.ERROR) {
        this._finishDockSwitch(
          "Switch failed. The original dock could not be restored."
        );
      }

      return;
    }

    if (
      source.state === ExtensionState.ERROR ||
      target.state === ExtensionState.ERROR
    ) {
      this._abortDockSwitch(
        "An extension error interrupted the transition."
      );
      return;
    }

    if (pending.phase === "disabling") {
      if (!isInactiveState(source.state))
        return;

      if (!isInactiveState(target.state)) {
        this._abortDockSwitch(
          "The target dock is not inactive."
        );
        return;
      }

      // Let GNOME Shell finish recording the change before asking for
      // the other dock (see _waitForShellToSettle).
      if (!pending.settled) {
        this._waitForShellToSettle();

        return;
      }

      pending.phase = "enabling";
      this._startDockSwitchTimeout("enabling");

      console.log(
        `[Dock Toggle] Enabling ${pending.toUuid}.`
      );

      try {
        if (!this._enableExtensionOnce(manager, pending.toUuid)) {
          this._abortDockSwitch(
            `Could not enable ${pending.toUuid}.`
          );
        }
      } catch (error) {
        console.error(
          "[Dock Toggle] Enable request failed:",
          error
        );

        this._abortDockSwitch(error.message);
      }

      return;
    }

    if (pending.phase === "enabling") {
      if (target.state !== ExtensionState.ACTIVE)
        return;

      this._finishDockSwitch(
        `Switch completed: ${pending.toUuid}.`,
        true
      );
    }
  }

  // Show the icon unless the "No icon" option is chosen
  _updateVisibility() {
    if (!this._panelButton) return;

    const action = this._settings.get_int("left-click-action");
    const visible = action !== ACTION_NO_ICON || !!this._switchImage;

    if (!visible) this._panelButton.menu.close();

    this._panelButton.container.visible = visible;
  }

  // Show the fixed image in place of the icon while the docks are switched
  _showSwitchImage() {
    // A new switch during the hold keeps the image already shown
    if (this._switchImageTimerId) {
      GLib.source_remove(this._switchImageTimerId);
      this._switchImageTimerId = null;
    }

    if (!this._panelButton || this._switchImage)
      return;

    const factor =
      St.ThemeContext.get_for_stage(global.stage).scale_factor || 1;
    const size = this._settings.get_int("icon-size") * factor;
    const width =
      size + 2 * this._settings.get_int("horizontal-padding") * factor;
    const scale = size / 16;
    const diameter = 2 * SWITCH_IMAGE_DOT_RADIUS * scale;
    const left = (width - size) / 2;

    const image = new St.Widget({
      layout_manager: new Clutter.FixedLayout(),
      width,
      height: size,
      y_align: Clutter.ActorAlign.CENTER,
    });

    SWITCH_IMAGE_COLORS.forEach((color, n) => {
      image.add_child(
        new St.Widget({
          x: left + SWITCH_IMAGE_DOT_X[n % 3] * scale - diameter / 2,
          y: SWITCH_IMAGE_DOT_Y[Math.floor(n / 3)] * scale - diameter / 2,
          width: diameter,
          height: diameter,
          style: `background-color: ${color}; border-radius: 99px;`,
        })
      );
    });

    this._panelButton.menu.close();
    this._panelButton.get_children().forEach((child) => child.hide());
    // The button draws its first child only, and ignores the pointer meanwhile
    this._panelButton.insert_child_at_index(image, 0);
    this._panelButton.reactive = false;
    this._switchImage = image;
    this._updateVisibility();
  }

  // Keep the image a little after a completed switch, then bring the icon back
  _endSwitchImage(holdMs) {
    if (!this._switchImage || this._switchImageTimerId)
      return;

    let held = 0;
    let last = Date.now();

    this._switchImageTimerId = GLib.timeout_add(
      GLib.PRIORITY_DEFAULT,
      SWITCH_IMAGE_TICK_MS,
      () => {
        const now = Date.now();
        held += Math.min(now - last, 2 * SWITCH_IMAGE_TICK_MS);
        last = now;

        if (held < holdMs)
          return GLib.SOURCE_CONTINUE;

        this._switchImageTimerId = null;
        this._clearSwitchImage();

        return GLib.SOURCE_REMOVE;
      }
    );
  }

  // Remove the image at once and bring the icon back
  _clearSwitchImage() {
    if (this._switchImageTimerId) {
      GLib.source_remove(this._switchImageTimerId);
      this._switchImageTimerId = null;
    }

    const image = this._switchImage;
    this._switchImage = null;

    if (!image)
      return;

    image.destroy();

    if (this._panelButton) {
      this._panelButton.get_children().forEach((child) => child.show());
      this._panelButton.reactive = true;
      this._updateVisibility();
    }
  }

  // Run a notification about a failed action
  _notifyActionError(message, error) {
    console.error(`${message}:`, error);
    Main.notifyError(this.metadata.name, `${message}: ${error.message}`);
  }

  // Ask for a setting to be filled in before the action can run
  _notifyMissingSetting(message) {
    Main.notify(this.metadata.name, message);
  }

  // Do what the "left-click-action" setting says
  _handleClickAction() {
    const action = this._settings.get_int("left-click-action");

    if (action === ACTION_NO_ICON || action === ACTION_DO_NOTHING)
      return;

    // Prevent rapid successive clicks
    const currentTimestamp = Date.now();
    const clickCooldown = this._settings.get_int("click-cooldown");

    if (currentTimestamp - this._lastClickTimestamp < clickCooldown)
      return;

    this._lastClickTimestamp = currentTimestamp;

    switch (action) {
      case ACTION_SHOW_OVERVIEW:
        Main.overview.toggle();
        break;

      case ACTION_SHOW_APPS_GRID:
        if (Main.overview.visible) {
          Main.overview.hide();
        } else {
          Main.overview.showApps();
        }
        break;

      case ACTION_HIDE_WINDOWS:
        this._toggleVisibleWindows();
        break;

      case ACTION_SYSTEM_MONITOR:
        try {
          GLib.spawn_command_line_async("gnome-system-monitor");
        } catch (e) {
          this._notifyActionError("Failed to launch the system monitor", e);
        }
        break;

      case ACTION_LAUNCH_APP:
        try {
          const appCommand = this._settings.get_string("left-click-app");
          if (!appCommand) {
            this._notifyMissingSetting(
              "Please set an app to launch in the extension preferences",
            );
            break;
          }
          GLib.spawn_command_line_async(appCommand);
        } catch (e) {
          this._notifyActionError("Failed to launch the app", e);
        }
        break;

      case ACTION_CUSTOM_COMMAND:
        try {
          const customCommand = this._settings.get_string(
            "left-custom-command",
          );
          if (!customCommand) {
            this._notifyMissingSetting(
              "Please set a custom command in the extension preferences",
            );
            break;
          }
          GLib.spawn_command_line_async(customCommand);
        } catch (e) {
          this._notifyActionError("Failed to run the custom command", e);
        }
        break;

      case ACTION_OPEN_WEBSITE:
        try {
          const url = this._settings.get_string("left-custom-website").trim();
          if (!url) {
            this._notifyMissingSetting(
              "Please set a website URL in the extension preferences",
            );
            break;
          }
          const appInfo = Gio.AppInfo.get_default_for_type("text/html", false);
          if (!appInfo) {
            this._notifyMissingSetting("No default web browser found");
            break;
          }
          // An address typed without a scheme (www.example.com) means https
          const target = /^[a-z][a-z0-9+.-]*:/i.test(url)
            ? url
            : `https://${url}`;
          appInfo.launch_uris([target], null);
        } catch (e) {
          this._notifyActionError("Failed to open the website", e);
        }
        break;

      case ACTION_OPEN_FOLDER:
        try {
          const homeDir = GLib.get_home_dir();
          let pathStr = this._settings.get_string("left-custom-folder").trim();
          if (!pathStr) pathStr = homeDir;

          const absolutePath =
            pathStr === "~" || pathStr.startsWith("~/")
              ? homeDir + pathStr.substring(1)
              : pathStr;

          let file = Gio.File.new_for_path(absolutePath);
          if (!file.query_exists(null)) {
            this._notifyMissingSetting(
              "Folder does not exist, opening the home directory instead",
            );
            file = Gio.File.new_for_path(homeDir);
          }

          const appInfo = Gio.AppInfo.get_default_for_type(
            "inode/directory",
            false,
          );
          if (!appInfo) {
            this._notifyMissingSetting("No default file manager found");
            break;
          }
          appInfo.launch([file], null);
        } catch (e) {
          this._notifyActionError("Failed to open the folder", e);
        }
        break;
    }
  }

  // Minimize the visible windows, or restore those this action minimized
  _toggleVisibleWindows() {
    try {
      const activeWs = global.workspace_manager.get_active_workspace();
      const wsIndex = activeWs.index();

      const windows = global
        .get_window_actors()
        .map((actor) => actor.meta_window)
        .filter((mw) => {
          if (!mw || !mw.can_minimize()) return false;

          const onActiveWorkspace =
            mw.get_workspace() === activeWs || mw.is_on_all_workspaces();
          if (!onActiveWorkspace) return false;

          const type = mw.get_window_type();
          return (
            type === Meta.WindowType.NORMAL ||
            type === Meta.WindowType.DIALOG ||
            type === Meta.WindowType.MODAL_DIALOG ||
            type === Meta.WindowType.UTILITY
          );
        });

      if (windows.length === 0) return;

      if (windows.some((mw) => !mw.minimized)) {
        const windowsToHide = windows.filter((mw) => !mw.minimized);
        windowsToHide.forEach((mw) => mw.minimize());
        this._desktopHiddenWindows[wsIndex] = windowsToHide;
      } else {
        (this._desktopHiddenWindows[wsIndex] || []).forEach((mw) => {
          if (mw?.minimized) mw.unminimize();
        });
        this._desktopHiddenWindows[wsIndex] = [];
      }
    } catch (e) {
      this._notifyActionError("Failed to hide or show the visible windows", e);
    }
  }

  // Called when extension is disabled by the user
  disable() {
    // Stop any wait for GNOME Shell, and remember a pending switch: GNOME Shell
    // disables then re-enables the extensions loaded after the one it disables
    // ("rebasing" of the extension order), which would otherwise erase it.
    this._clearSettling(this._dockSwitch);

    this._suspendedDockSwitch = this._dockSwitch
      ? {
          fromUuid: this._dockSwitch.fromUuid,
          toUuid: this._dockSwitch.toUuid,
          phase: this._dockSwitch.phase,
          suspendedAt: Date.now(),
        }
      : null;

    // Invalidate pending dock switch operations.
    this._dockSwitchGeneration++;

    if (this._deferredToggleId) {
      GLib.source_remove(this._deferredToggleId);
      this._deferredToggleId = null;
    }
    this._dockActiveSince = null;

    // Remove any pending timeout.
    this._clearDockSwitchTimeout();

    // Release the switch state.
    this._dockSwitch = null;

    if (this._extensionStateChangedId) {
      Main.extensionManager.disconnect(
        this._extensionStateChangedId
      );
      this._extensionStateChangedId = null;
    }

    if (this._settingsChangedHandlers) {
      this._settingsChangedHandlers.forEach((handler) =>
        this._settings.disconnect(handler),
      );
      this._settingsChangedHandlers = null;
    }

    if (this._buttonPressHandler) {
      this._panelButton.disconnect(this._buttonPressHandler);
      this._buttonPressHandler = null;
    }

    if (this._touchHandler) {
      this._panelButton.disconnect(this._touchHandler);
      this._touchHandler = null;
    }

    this._clearMenuAutoClose();

    this._clearSwitchImage();

    // Remove the button from the panel
    this._panelButton?.destroy();
    this._panelButton = null;

    this._desktopHiddenWindows = null;
    this._settings = null;
  }

  // GNOME Shell records a disabled extension in 'disabled-extensions' after
  // announcing that it is inactive. A request for the other dock sent before
  // that record is written can be overwritten by it. Wait until the record is
  // there, then carry on with the switch.
  _waitForShellToSettle() {
    const pending = this._dockSwitch;

    if (!pending || pending.waiting)
      return;

    pending.waiting = true;

    const settle = { signalId: 0, idleId: 0, timeoutId: 0 };
    pending.settle = settle;

    console.log(
      "[Dock Toggle] Waiting for GNOME Shell to record the change."
    );

    const check = () => {
      if (this._dockSwitch !== pending || pending.settled) {
        this._clearSettling(pending);

        return;
      }

      const disabled = global.settings.get_strv("disabled-extensions");

      if (!disabled.includes(pending.fromUuid))
        return;

      if (settle.signalId) {
        global.settings.disconnect(settle.signalId);
        settle.signalId = 0;
      }

      if (settle.idleId)
        return;

      // Let GNOME Shell finish handling this change first.
      settle.idleId = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
        settle.idleId = 0;
        this._requestTargetEnable(pending);

        return GLib.SOURCE_REMOVE;
      });
    };

    settle.signalId = global.settings.connect(
      "changed::disabled-extensions",
      check
    );

    // Upper limit, in case GNOME Shell never records the change.
    settle.timeoutId = GLib.timeout_add(
      GLib.PRIORITY_DEFAULT,
      SETTLE_TIMEOUT_MS,
      () => {
        settle.timeoutId = 0;

        if (this._dockSwitch === pending && !pending.settled) {
          console.log(
            "[Dock Toggle] Waiting for GNOME Shell timed out; continuing."
          );
          this._requestTargetEnable(pending);
        } else {
          this._clearSettling(pending);
        }

        return GLib.SOURCE_REMOVE;
      }
    );

    check();
  }

  // Continue the switch once GNOME Shell has settled.
  _requestTargetEnable(pending) {
    this._clearSettling(pending);

    if (this._dockSwitch !== pending || pending.settled)
      return;

    pending.settled = true;
    this._advanceDockSwitch();
  }

  // Release the signal and sources used while waiting for GNOME Shell.
  _clearSettling(pending) {
    const settle = pending?.settle;

    if (!settle)
      return;

    if (settle.signalId) {
      global.settings.disconnect(settle.signalId);
      settle.signalId = 0;
    }

    if (settle.idleId) {
      GLib.source_remove(settle.idleId);
      settle.idleId = 0;
    }

    if (settle.timeoutId) {
      GLib.source_remove(settle.timeoutId);
      settle.timeoutId = 0;
    }
  }

  // Close the context menu after a few seconds, unless the pointer is on it.
  _startMenuAutoClose() {
    this._clearMenuAutoClose();

    this._menuAutoCloseId = GLib.timeout_add(
      GLib.PRIORITY_DEFAULT,
      MENU_AUTO_CLOSE_MS,
      () => {
        this._menuAutoCloseId = null;
        this._panelButton?.menu.close();

        return GLib.SOURCE_REMOVE;
      }
    );
  }

  // Cancel the automatic closing of the context menu.
  _clearMenuAutoClose() {
    if (this._menuAutoCloseId) {
      GLib.source_remove(this._menuAutoCloseId);
      this._menuAutoCloseId = null;
    }
  }
}
