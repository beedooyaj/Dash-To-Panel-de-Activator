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

import Adw from "gi://Adw";
import Gio from "gi://Gio";
import Gtk from "gi://Gtk";
import GLib from "gi://GLib";
import { ExtensionPreferences } from "resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js";

// Supported MIME file types for the 'Icon Path' file chooser
const IMAGE_MIME_TYPES = ["image/*", "application/x-ico", "application/ico"];

// Path helper functions
const toDisplayPath = (absolutePath) => {
  const homeDir = GLib.get_home_dir();
  if (absolutePath === homeDir) return "~";
  if (absolutePath.startsWith(homeDir + "/")) {
    return "~" + absolutePath.substring(homeDir.length);
  }
  return absolutePath;
};

const toAbsolutePath = (displayPath) => {
  if (displayPath === "~") return GLib.get_home_dir();
  if (displayPath.startsWith("~/")) {
    return GLib.get_home_dir() + displayPath.substring(1);
  }
  return displayPath;
};

// Helper for Flatpak detection
const extractFlatpakId = (execLine, fallbackId) => {
  let clean = execLine.replace(/%[fFuUdDnNickvm]/g, "").trim();
  let parts = clean.split(/\s+/);
  let idx = parts.findIndex((p) => p.endsWith("flatpak") || p === "flatpak");
  if (idx === -1 || parts[idx + 1] !== "flatpak run") return null;
  for (let i = idx + 2; i < parts.length; i++) {
    if (!parts[i].startsWith("-")) return parts[i];
  }
  return fallbackId;
};

// === MAIN CLASS ===
export default class TopPanelLogoPreferences extends ExtensionPreferences {
  fillPreferencesWindow(window) {
    window.default_height = 800;

    const settings = this.getSettings();

    // Unpack settings
    const iconPath =
      settings.get_string("icon-path") ||
      settings.settings_schema
        .get_key("icon-path")
        .get_default_value()
        .unpack() ||
      "/";

    const iconPosition =
      settings.get_string("icon-position") ||
      settings.settings_schema
        .get_key("icon-position")
        .get_default_value()
        .unpack() ||
      "left";

    const iconOrder =
      settings.get_int("icon-order") ||
      settings.settings_schema
        .get_key("icon-order")
        .get_default_value()
        .unpack() ||
      0;

    const iconSize =
      settings.get_int("icon-size") ||
      settings.settings_schema
        .get_key("icon-size")
        .get_default_value()
        .unpack() ||
      32;

    const iconPadding =
      settings.get_int("horizontal-padding") ||
      settings.settings_schema
        .get_key("horizontal-padding")
        .get_default_value()
        .unpack() ||
      4;

    const cooldownDelay =
      settings.get_int("click-cooldown") ||
      settings.settings_schema
        .get_key("click-cooldown")
        .get_default_value()
        .unpack() ||
      300;

    // Create preferences page and main group container
    const page = new Adw.PreferencesPage();
    window.add(page);
    const mainGroup = new Adw.PreferencesGroup();
    page.add(mainGroup);

    // Vertical box to hold preference categories
    const prefsBox = new Gtk.Box({
      orientation: Gtk.Orientation.VERTICAL,
      spacing: 12,
      margin_top: 6,
      margin_bottom: 6,
      margin_start: 6,
      margin_end: 6,
    });
    mainGroup.add(prefsBox);

    // === ICON SETTINGS GROUP ===
    const iconGroup = new Adw.PreferencesGroup({ title: "Icon Settings" });
    prefsBox.append(iconGroup);

    // Icon Path
    const iconPathRow = new Adw.ActionRow({
      title: "Path",
    });
    const iconPathInfoButton = new Gtk.Button({
      icon_name: "help-about-symbolic",
      tooltip_text: "Supports icon and image MIME file types",
      has_tooltip: true,
      css_classes: ["flat"],
      valign: Gtk.Align.CENTER,
    });
    // Keep tooltip visible when button is clicked
    iconPathInfoButton.connect("clicked", (button) => {
      button.set_tooltip_text(button.get_tooltip_text());
      return true; // Stop event propagation
    });
    const iconPathEntry = new Gtk.Entry({
      text: toDisplayPath(iconPath),
      hexpand: true,
      placeholder_text: "/path/to/icon",
      valign: Gtk.Align.CENTER,
    });

    // Convert and save on Enter
    iconPathEntry.connect("activate", () => {
      const absolute = toAbsolutePath(iconPathEntry.get_text());
      settings.set_string("icon-path", absolute);
      iconPathEntry.set_text(toDisplayPath(absolute));
    });

    // Convert and save on focus-out
    iconPathEntry.connect("notify::has-focus", (entry) => {
      if (!entry.has_focus) {
        const absolute = toAbsolutePath(entry.get_text());
        settings.set_string("icon-path", absolute);
        entry.set_text(toDisplayPath(absolute));
      }
    });

    // FileChooser for iconPathEntry
    let lastUsedFolder = null;
    const fileChooserButton = new Gtk.Button({
      icon_name: "document-open-symbolic",
      tooltip_text: "Browse for icon file",
      has_tooltip: true,
      css_classes: ["raised"],
      valign: Gtk.Align.CENTER,
    });
    fileChooserButton.connect("clicked", () => {
      const fileChooser = new Gtk.FileChooserDialog({
        title: "Select Icon File",
        action: Gtk.FileChooserAction.OPEN,
        transient_for: window,
        modal: true,
      });
      fileChooser.add_button("Cancel", Gtk.ResponseType.CANCEL);
      fileChooser.add_button("Select", Gtk.ResponseType.OK);

      // Set current folder to last used folder if available and valid
      if (lastUsedFolder) {
        try {
          if (GLib.file_test(lastUsedFolder, GLib.FileTest.IS_DIR)) {
            const folderFile = Gio.File.new_for_path(lastUsedFolder);
            fileChooser.set_current_folder(folderFile);
          } else {
            // If folder no longer exists, reset the variable
            lastUsedFolder = null;
          }
        } catch (error) {
          console.error(`Error accessing last used folder: ${error}`);
          lastUsedFolder = null; // Reset if there's any error
        }
      }

      // Restrict filetypes
      const imgFilter = new Gtk.FileFilter();
      imgFilter.set_name("Image Files");
      IMAGE_MIME_TYPES.forEach((m) => imgFilter.add_mime_type(m));
      fileChooser.add_filter(imgFilter);

      fileChooser.connect("response", (dlg, resp) => {
        if (resp === Gtk.ResponseType.OK) {
          const file = dlg.get_file();
          if (file) {
            const absolutePath = file.get_path();
            try {
              // Try to remember parent directory
              const parentDir = file.get_parent();
              if (parentDir) {
                const parentPath = parentDir.get_path();
                if (GLib.file_test(parentPath, GLib.FileTest.IS_DIR)) {
                  lastUsedFolder = parentPath;
                }
              }
            } catch (error) {
              console.error(`Error remembering folder: ${error}`);
            }
            if (!GLib.file_test(absolutePath, GLib.FileTest.EXISTS)) {
              window.add_toast(
                new Adw.Toast({
                  title: "Icon file does not exist or cannot be accessed",
                  timeout: 3,
                }),
              );
            } else {
              settings.set_string("icon-path", absolutePath);
              iconPathEntry.set_text(toDisplayPath(absolutePath));
            }
          }
        }
        dlg.close();
      });
      fileChooser.show();
    });

    iconPathRow.add_suffix(iconPathInfoButton);
    iconPathRow.add_suffix(iconPathEntry);
    iconPathRow.add_suffix(fileChooserButton);
    iconGroup.add(iconPathRow);

    // Icon Position
    const positionRow = new Adw.ActionRow({
      title: "Position",
    });
    const segmentedBox = new Gtk.Box({
      orientation: Gtk.Orientation.HORIZONTAL,
      css_classes: ["linked"],
      valign: Gtk.Align.CENTER,
      halign: Gtk.Align.CENTER,
    });
    const leftButton = new Gtk.ToggleButton({
      label: "Left",
      active: iconPosition === "left",
    });
    const centerButton = new Gtk.ToggleButton({
      label: "Center",
      active: iconPosition === "center",
    });
    const rightButton = new Gtk.ToggleButton({
      label: "Right",
      active: iconPosition === "right",
    });
    centerButton.set_group(leftButton);
    rightButton.set_group(leftButton);
    leftButton.connect("toggled", () => {
      if (leftButton.active) settings.set_string("icon-position", "left");
    });
    centerButton.connect("toggled", () => {
      if (centerButton.active) settings.set_string("icon-position", "center");
    });
    rightButton.connect("toggled", () => {
      if (rightButton.active) settings.set_string("icon-position", "right");
    });
    segmentedBox.append(leftButton);
    segmentedBox.append(centerButton);
    segmentedBox.append(rightButton);
    positionRow.add_suffix(segmentedBox);
    iconGroup.add(positionRow);

    // Icon Order
    const iconOrderRow = new Adw.ActionRow({
      title: "Order",
    });
    const iconOrderInfoButton = new Gtk.Button({
      icon_name: "help-about-symbolic",
      tooltip_text: "Order of the icon within the panel (0 = leftmost)",
      has_tooltip: true,
      css_classes: ["flat"],
      valign: Gtk.Align.CENTER,
    });
    // Keep tooltip visible when button is clicked
    iconOrderInfoButton.connect("clicked", (button) => {
      button.set_tooltip_text(button.get_tooltip_text());
      return true; // Stop event propagation
    });
    const iconOrderSpin = new Gtk.SpinButton({
      adjustment: new Gtk.Adjustment({
        lower: -1,
        upper: 9,
        step_increment: 1,
      }),
      numeric: true,
      width_chars: 1,
      valign: Gtk.Align.CENTER,
      halign: Gtk.Align.CENTER,
    });
    iconOrderSpin.set_value(iconOrder);
    iconOrderSpin.connect("value-changed", () =>
      settings.set_int("icon-order", iconOrderSpin.get_value()),
    );
    iconOrderRow.add_suffix(iconOrderInfoButton);
    iconOrderRow.add_suffix(iconOrderSpin);
    iconGroup.add(iconOrderRow);

    const sizePaddingBgGroup = new Adw.PreferencesGroup({
      title: "",
    });
    prefsBox.append(sizePaddingBgGroup);

    // Icon Size
    const iconSizeRow = new Adw.ActionRow({
      title: "Size (px)",
      css_classes: ["spaced-top"],
    });
    const iconSizeSpin = new Gtk.SpinButton({
      adjustment: new Gtk.Adjustment({
        lower: 16,
        upper: 128,
        step_increment: 1,
      }),
      numeric: true,
      digits: 0,
      width_chars: 2,
      valign: Gtk.Align.CENTER,
      halign: Gtk.Align.CENTER,
    });
    iconSizeSpin.set_value(iconSize);
    iconSizeSpin.connect("value-changed", () =>
      settings.set_int("icon-size", iconSizeSpin.get_value()),
    );
    iconSizeRow.add_suffix(iconSizeSpin);
    sizePaddingBgGroup.add(iconSizeRow);

    // Icon Padding
    const paddingRow = new Adw.ActionRow({ title: "Padding (px)" });
    const paddingSpin = new Gtk.SpinButton({
      adjustment: new Gtk.Adjustment({
        lower: 0,
        upper: 48,
        step_increment: 1,
      }),
      numeric: true,
      digits: 0,
      width_chars: 2,
      valign: Gtk.Align.CENTER,
      halign: Gtk.Align.CENTER,
    });
    paddingSpin.set_value(iconPadding);
    paddingSpin.connect("value-changed", () =>
      settings.set_int("horizontal-padding", paddingSpin.get_value()),
    );
    paddingRow.add_suffix(paddingSpin);
    sizePaddingBgGroup.add(paddingRow);

    // Unpack background settings
    const backgroundMode =
      settings.get_string("background-mode") ||
      settings.settings_schema
        .get_key("background-mode")
        .get_default_value()
        .unpack() ||
      "transparent";

    const backgroundColor =
      settings.get_string("background-color") ||
      settings.settings_schema
        .get_key("background-color")
        .get_default_value()
        .unpack() ||
      "#ffffff";

    const backgroundOpacity =
      settings.get_int("background-opacity") ||
      settings.settings_schema
        .get_key("background-opacity")
        .get_default_value()
        .unpack() ||
      30;

    // Background Mode
    const modeRow = new Adw.ComboRow({ title: "Background Color" });
    const modeModel = new Gtk.StringList();
    modeModel.append("Transparent");
    modeModel.append("Custom");
    modeRow.model = modeModel;
    modeRow.selected = backgroundMode === "custom" ? 1 : 0;

    modeRow.connect("notify::selected", () => {
      const isCustom = modeRow.get_selected() === 1;
      settings.set_string(
        "background-mode",
        isCustom ? "custom" : "transparent",
      );
      // Toggle visibility of color/opacity rows
      colorRow.set_visible(isCustom);
      opacityRow.set_visible(isCustom);
    });
    sizePaddingBgGroup.add(modeRow);

    // Background Color
    const colorRow = new Adw.ActionRow({ title: "Color" });
    const colorEntry = new Gtk.Entry({
      text: backgroundColor,
      hexpand: false,
      placeholder_text: "#RRGGBB",
      valign: Gtk.Align.CENTER,
      width_chars: 9,
    });
    // Validate and save hex color
    colorEntry.connect("changed", () => {
      const val = colorEntry.get_text().trim();
      if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
        settings.set_string("background-color", val);
      }
    });

    // Color swatch button
    const colorSwatch = new Gtk.Button({
      valign: Gtk.Align.CENTER,
      css_classes: ["raised"],
      tooltip_text: "Choose color",
    });

    // DrawingArea for color preview
    const colorPreview = new Gtk.DrawingArea({
      width_request: 24,
      height_request: 24,
    });
    colorPreview.set_draw_func((area, cr, width, height) => {
      const hex = colorEntry.get_text().trim();
      if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
        const r = parseInt(hex.slice(1, 3), 16) / 255;
        const g = parseInt(hex.slice(3, 5), 16) / 255;
        const b = parseInt(hex.slice(5, 7), 16) / 255;
        cr.setSourceRGB(r, g, b);
        cr.rectangle(0, 0, width, height);
        cr.fill();
        // Optional border
        cr.setSourceRGB(0.2, 0.2, 0.2);
        cr.setLineWidth(1);
        cr.stroke();
      }
    });

    colorSwatch.set_child(colorPreview);

    // Redraw swatch when entry changes
    colorEntry.connect("changed", () => {
      colorPreview.queue_draw();
    });

    // Open color chooser
    colorSwatch.connect("clicked", () => {
      const chooser = new Gtk.ColorChooserWidget({
        use_alpha: false,
      });

      const dialog = new Gtk.Dialog({
        title: "Choose Background Color",
        transient_for: window,
        use_header_bar: true,
        modal: true,
      });

      dialog.add_button("Cancel", Gtk.ResponseType.CANCEL);
      dialog.add_button("OK", Gtk.ResponseType.OK);
      dialog.set_default_response(Gtk.ResponseType.OK);

      dialog.get_content_area().append(chooser);
      dialog.set_default_size(400, 350);

      dialog.connect("response", (dlg, resp) => {
        if (resp === Gtk.ResponseType.OK) {
          const rgba = chooser.get_rgba();
          const toHex = (c) =>
            Math.round(c * 255)
              .toString(16)
              .padStart(2, "0");
          const newHex = `#${toHex(rgba.red)}${toHex(rgba.green)}${toHex(rgba.blue)}`;
          settings.set_string("background-color", newHex);
          colorEntry.set_text(newHex);
        }
        dlg.destroy();
      });

      dialog.present();
    });

    colorRow.add_suffix(colorEntry);
    colorRow.add_suffix(colorSwatch);
    sizePaddingBgGroup.add(colorRow);

    // Background Opacity
    const opacityRow = new Adw.ActionRow({ title: "Opacity" });
    const opacityInfoButton = new Gtk.Button({
      icon_name: "help-about-symbolic",
      tooltip_text:
        "Transparency level (0 = fully transparent, 100 = fully opaque)",
      has_tooltip: true,
      css_classes: ["flat"],
      valign: Gtk.Align.CENTER,
    });
    opacityInfoButton.connect("clicked", (button) => {
      button.set_tooltip_text(button.get_tooltip_text());
      return true;
    });

    const opacityScale = new Gtk.Scale({
      adjustment: new Gtk.Adjustment({
        lower: 0,
        upper: 100,
        step_increment: 1,
        page_increment: 10,
      }),
      digits: 0,
      hexpand: true,
      valign: Gtk.Align.CENTER,
      draw_value: true,
      value_pos: Gtk.PositionType.RIGHT,
    });
    opacityScale.set_value(backgroundOpacity);
    opacityScale.connect("value-changed", () =>
      settings.set_int("background-opacity", opacityScale.get_value()),
    );

    opacityRow.add_suffix(opacityInfoButton);
    opacityRow.add_suffix(opacityScale);
    sizePaddingBgGroup.add(opacityRow);

    // Set initial visibility
    const isCustomInit = backgroundMode === "custom";
    colorRow.set_visible(isCustomInit);
    opacityRow.set_visible(isCustomInit);

    // Click Cooldown
    const clickCooldownGroup = new Adw.PreferencesGroup({
      title: "",
    });
    prefsBox.append(clickCooldownGroup);
    const cooldownRow = new Adw.ActionRow({
      title: "Click Cooldown (ms)",
      css_classes: ["spaced-top"],
    });
    const cooldownInfoButton = new Gtk.Button({
      icon_name: "help-about-symbolic",
      tooltip_text: "Prevents rapid accidental clicks (0 = disable)",
      has_tooltip: true,
      css_classes: ["flat"],
      valign: Gtk.Align.CENTER,
    });
    // Keep tooltip visible when button is clicked
    cooldownInfoButton.connect("clicked", (button) => {
      button.set_tooltip_text(button.get_tooltip_text());
      return true; // Stop event propagation
    });
    const cooldownSpin = new Gtk.SpinButton({
      adjustment: new Gtk.Adjustment({
        lower: 0,
        upper: 5000,
        step_increment: 50,
        page_increment: 100,
      }),
      numeric: true,
      digits: 0,
      width_chars: 4,
      valign: Gtk.Align.CENTER,
      halign: Gtk.Align.CENTER,
    });
    cooldownSpin.set_value(cooldownDelay);
    cooldownSpin.connect("value-changed", () =>
      settings.set_int("click-cooldown", cooldownSpin.get_value()),
    );
    cooldownRow.add_suffix(cooldownInfoButton);
    cooldownRow.add_suffix(cooldownSpin);
    clickCooldownGroup.add(cooldownRow);

    // === DOCK SWITCHING ===
    const dockSwitchGroup = new Adw.PreferencesGroup({
      title: "Dock Switching",
    });
    prefsBox.append(dockSwitchGroup);

    const dockSwitchRow = new Adw.ActionRow({
      title: "Switch Dock",
      subtitle: "Toggle between Dash-to-Panel and Ubuntu Dock",
    });

    const dockSwitchButton = new Gtk.Button({
      label: "Switch",
      valign: Gtk.Align.CENTER,
      css_classes: ["suggested-action"],
    });

    dockSwitchButton.connect("clicked", () => {
      const currentRequest = settings.get_int("toggle-request");
      settings.set_int(
        "toggle-request",
        currentRequest === 2147483647 ? 0 : currentRequest + 1
      );
    });

    dockSwitchRow.add_suffix(dockSwitchButton);
    dockSwitchGroup.add(dockSwitchRow);

    // === RESTORE DEFAULTS ===
    const restoreDefaultsGroup = new Adw.PreferencesGroup();
    page.add(restoreDefaultsGroup);
    const restoreButton = new Gtk.Button({
      label: "Restore Defaults",
      css_classes: ["destructive-action"],
      halign: Gtk.Align.CENTER,
      hexpand: false,
    });

    restoreButton.connect("clicked", () => {
      // Create confirmation dialog
      const dialog = new Adw.MessageDialog({
        transient_for: window,
        heading: "Restore Defaults",
        body: "All settings will be restored to their default values. Continue?",
        close_response: "cancel",
      });
      dialog.add_response("cancel", "Cancel");
      dialog.add_response("restore", "Restore");
      dialog.set_response_appearance(
        "restore",
        Adw.ResponseAppearance.DESTRUCTIVE,
      );
      dialog.connect("response", (self, response) => {
        if (response === "restore") {
          restoreAllDefaults();
        }
      });
      dialog.present();
    });

    restoreDefaultsGroup.add(restoreButton);

    // Helper function to restore all defaults
    const restoreAllDefaults = () => {
      let defIconPath = settings.settings_schema
        .get_key("icon-path")
        .get_default_value();
      settings.set_value("icon-path", defIconPath);
      iconPathEntry.set_text(toDisplayPath(defIconPath.unpack()));

      let defIconPosition = settings.settings_schema
        .get_key("icon-position")
        .get_default_value();
      settings.set_value("icon-position", defIconPosition);
      const defPosition = defIconPosition.unpack();
      leftButton.active = defPosition === "left";
      centerButton.active = defPosition === "center";
      rightButton.active = defPosition === "right";

      let defIconOrder = settings.settings_schema
        .get_key("icon-order")
        .get_default_value();
      settings.set_value("icon-order", defIconOrder);
      iconOrderSpin.set_value(defIconOrder.unpack());
      iconOrderSpin.emit("value-changed");

      let defIconSize = settings.settings_schema
        .get_key("icon-size")
        .get_default_value();
      settings.set_value("icon-size", defIconSize);
      iconSizeSpin.set_value(defIconSize.unpack());
      iconSizeSpin.emit("value-changed");

      let defPadding = settings.settings_schema
        .get_key("horizontal-padding")
        .get_default_value();
      settings.set_value("horizontal-padding", defPadding);
      paddingSpin.set_value(defPadding.unpack());
      paddingSpin.emit("value-changed");

      let defCooldown = settings.settings_schema
        .get_key("click-cooldown")
        .get_default_value();
      settings.set_value("click-cooldown", defCooldown);
      cooldownSpin.set_value(defCooldown.unpack());
      cooldownSpin.emit("value-changed");

      let defBgMode = settings.settings_schema
        .get_key("background-mode")
        .get_default_value();
      settings.set_value("background-mode", defBgMode);
      modeRow.set_selected(defBgMode.unpack() === "custom" ? 1 : 0);
      modeRow.notify("selected");

      let defBgColor = settings.settings_schema
        .get_key("background-color")
        .get_default_value();
      settings.set_value("background-color", defBgColor);
      colorEntry.set_text(defBgColor.unpack());
      colorEntry.emit("changed");

      let defBgOpacity = settings.settings_schema
        .get_key("background-opacity")
        .get_default_value();
      settings.set_value("background-opacity", defBgOpacity);
      opacityScale.set_value(defBgOpacity.unpack());
      opacityScale.emit("value-changed");
    };
  }
}
