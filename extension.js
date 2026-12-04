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
import Clutter from "gi://Clutter";
import * as PopupMenu from "resource:///org/gnome/shell/ui/popupMenu.js";
import { ExtensionState } from
  "resource:///org/gnome/shell/misc/extensionUtils.js";

const DTP_UUID = "dash-to-panel@jderose9.github.com";
const DOCK_UUID = "ubuntu-dock@ubuntu.com";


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

    const currentParent = this._panelButton.get_parent();

    // Initial add
    if (!currentParent) {
      Main.panel.addToStatusArea(
        this.uuid,
        this._panelButton,
        iconOrder,
        iconPosition,
      );
      return;
    }

    // If already in correct container, check order
    if (currentParent === targetContainer) {
      const currentIndex = targetContainer
        .get_children()
        .indexOf(this._panelButton);
      if (currentIndex !== iconOrder) {
        targetContainer.set_child_at_index(this._panelButton, iconOrder);
      }
      return;
    }

    // Else, move to correct container
    currentParent.remove_child(this._panelButton);
    targetContainer.insert_child_at_index(this._panelButton, iconOrder);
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
    this._dockSwitch = null;
    this._extensionStateChangedId = null;
    this._dockSwitchTimeoutId = null;
    this._dockSwitchGeneration = 0;
    this._settings = this.getSettings();
    this._extensionStateChangedId =
      Main.extensionManager.connect(
        "extension-state-changed",
        (_manager, extension) => {
          if (extension.uuid !== DTP_UUID &&
              extension.uuid !== DOCK_UUID)
            return;

          this._advanceDockSwitch();
        }
      );

    // Remember last click time for preventing rapid succesive clicks
    this._lastClickTimestamp = 0;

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

    // Create icon and add it to button
    this._updateIcon();

    // Add button to panel
    this._updatePosition();

    // Apply background color / transparency
    this._updateBackground();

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
    ];

    // Handle mouse click events (left/right click)
    this._buttonPressHandler = this._panelButton.connect_after(
      "button-press-event",
      (_actor, event) => {
        const button = event.get_button();

        if (button === Clutter.BUTTON_PRIMARY) {
          this._panelButton.menu.close();
          this._handleClickAction(1);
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
          this._handleClickAction(1);

          return Clutter.EVENT_STOP;
        }

        return Clutter.EVENT_PROPAGATE;
      },
    );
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
      const message =
        `Inconsistent dock states: Dash-to-Panel=${dtp.state}, Ubuntu Dock=${dock.state}.`;
      console.error(`[Dock Toggle] ${message}`);
      Main.notify("Dash-To-Panel (de)activator", message);
      return;
    }

    this._dockSwitch = {
      fromUuid,
      toUuid,
      phase: "disabling"
    };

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
  _finishDockSwitch(message) {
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

    this._dockSwitch = null;
    this._dockSwitchGeneration++;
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

      pending.phase = "enabling";
      this._startDockSwitchTimeout("enabling");

      console.log(
        `[Dock Toggle] Enabling ${pending.toUuid}.`
      );

      try {
        if (!manager.enableExtension(pending.toUuid)) {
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
        `Switch completed: ${pending.toUuid}.`
      );
    }
  }

  // Handle clicks to show the applications grid
  _handleClickAction(action) {
    if (action !== 1)
      return;

    // Prevent rapid successive clicks
    const currentTimestamp = Date.now();
    const clickCooldown = this._settings.get_int("click-cooldown");

    if (currentTimestamp - this._lastClickTimestamp < clickCooldown)
      return;

    this._lastClickTimestamp = currentTimestamp;

    if (Main.overview.visible) {
      Main.overview.hide();
    } else {
      Main.overview.showApps();
    }
  }

  // Called when extension is disabled by the user
  disable() {
    // Invalidate pending dock switch operations.
    this._dockSwitchGeneration++;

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

    // Remove the button from the panel
    this._panelButton?.destroy();
    this._panelButton = null;

    this._settings = null;
  }
}
