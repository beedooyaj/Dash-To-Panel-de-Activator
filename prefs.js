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

// Application ID of a "flatpak run ..." command line
const extractFlatpakId = (execLine, fallbackId) => {
  const parts = execLine.replace(/%[a-zA-Z%]/g, "").trim().split(/\s+/);
  const runIndex = parts.findIndex(
    (part, i) => i > 0 && part === "run" && parts[i - 1].endsWith("flatpak"),
  );
  if (runIndex !== -1) {
    for (let i = runIndex + 1; i < parts.length; i++) {
      if (!parts[i].startsWith("-")) return parts[i];
    }
  }
  return fallbackId.replace(/\.desktop$/, "");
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
      settings.get_int("icon-order");

    const iconSize =
      settings.get_int("icon-size");

    const iconPadding =
      settings.get_int("horizontal-padding");

    const cooldownDelay =
      settings.get_int("click-cooldown");

    const leftClickAction =
      settings.get_int("left-click-action");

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

    // === NO ICON OR LEFT CLICK ACTION (list order = 'left-click-action' values) ===
    const OPTION_NO_ICON = 0;
    const actions = [
      "No icon",
      "Do Nothing",
      "Show Overview",
      "Show Apps Grid",
      "Hide Visible Windows",
      "Open System Monitor",
      "Launch App",
      "Custom Command",
      "Open Website",
      "Open Folder",
    ];

    const iconGroup = new Adw.PreferencesGroup({ title: "Icon Settings" });
    prefsBox.append(iconGroup);

    // App Chooser dialog with Flatpak handling
    const makeAppChooserHandler = (entry, key) => () => {
      const appChooser = new Gtk.AppChooserDialog({
        transient_for: window,
        modal: true,
      });
      const widget = appChooser.get_widget();
      widget.set({
        show_all: true,
        show_other: true,
      });
      appChooser.set_resizable(true);
      appChooser.set_default_size(600, 400);
      appChooser.connect("response", (dlg, resp) => {
        if (resp === Gtk.ResponseType.OK) {
          const appInfo = widget.get_app_info();
          if (appInfo) {
            let cmd = appInfo.get_executable();
            try {
              const deskInfo = Gio.DesktopAppInfo.new(appInfo.get_id());
              if (deskInfo) {
                const execLine = deskInfo.get_commandline();
                if (execLine && execLine.includes("flatpak run")) {
                  const appId = extractFlatpakId(execLine, appInfo.get_id());
                  cmd = `flatpak run ${appId}`;
                }
              }
            } catch (e) {
              console.log(
                "Could not get app id from Gio.DesktopAppInfo, using executable: ",
                e,
              );
            }
            settings.set_string(key, cmd);
            entry.set_text(toDisplayPath(cmd));
          }
        }
        dlg.destroy();
      });
      appChooser.show();
    };

    // Folder Chooser dialog
    const makeFolderChooserHandler = (entry, key) => () => {
      const chooser = new Gtk.FileChooserDialog({
        title: "Select Folder",
        transient_for: window,
        modal: true,
      });
      chooser.set_action(Gtk.FileChooserAction.SELECT_FOLDER);
      chooser.add_button("_Cancel", Gtk.ResponseType.CANCEL);
      chooser.add_button("_Select", Gtk.ResponseType.OK);
      const current = settings.get_string(key) || GLib.get_home_dir();
      try {
        const file = Gio.File.new_for_path(current);
        chooser.set_current_folder(file);
      } catch (e) {
        console.log("Could not set initial folder:", e);
      }
      chooser.connect("response", (dlg, resp) => {
        if (resp === Gtk.ResponseType.OK) {
          const folder = chooser.get_file();
          if (folder) {
            const path = folder.get_path();
            if (path) {
              settings.set_string(key, path);
              entry.set_text(toDisplayPath(path));
            }
          }
        }
        dlg.destroy();
      });
      chooser.present();
    };

    const actionCombo = new Adw.ComboRow({
      title: "Hide icon or chosen action",
      subtitle: "Hide the icon or redefine the left-click action.",
    });
    const actionModel = new Gtk.StringList();
    actions.forEach((a) => actionModel.append(a));
    actionCombo.model = actionModel;
    actionCombo.selected = leftClickAction;
    iconGroup.add(actionCombo);

    // App to launch
    const appRow = new Adw.ActionRow({ title: "App to Launch" });
    const appInfoButton = new Gtk.Button({
      icon_name: "help-about-symbolic",
      tooltip_text:
        "Supports regular apps, Flatpaks, AppImages and .desktop files",
      has_tooltip: true,
      css_classes: ["flat"],
      valign: Gtk.Align.CENTER,
    });
    // Keep tooltip visible when button is clicked
    appInfoButton.connect("clicked", (button) => {
      button.set_tooltip_text(button.get_tooltip_text());
      return true; // Stop event propagation
    });
    const appEntry = new Gtk.Entry({
      text: toDisplayPath(settings.get_string("left-click-app")),
      hexpand: true,
      placeholder_text: "App or executable",
      valign: Gtk.Align.CENTER,
    });
    const saveAppEntry = () => {
      const absolute = toAbsolutePath(appEntry.get_text());
      settings.set_string("left-click-app", absolute);
      appEntry.set_text(toDisplayPath(absolute));
    };
    appEntry.connect("activate", saveAppEntry);
    appEntry.connect("notify::has-focus", (entry) => {
      if (!entry.has_focus) saveAppEntry();
    });
    const appChooserButton = new Gtk.Button({
      label: "Choose",
      valign: Gtk.Align.CENTER,
    });
    appChooserButton.connect(
      "clicked",
      makeAppChooserHandler(appEntry, "left-click-app"),
    );
    appRow.add_suffix(appInfoButton);
    appRow.add_suffix(appEntry);
    appRow.add_suffix(appChooserButton);
    iconGroup.add(appRow);

    // Custom command
    const commandRow = new Adw.ActionRow({ title: "Custom Command" });
    const commandInfoButton = new Gtk.Button({
      icon_name: "help-about-symbolic",
      tooltip_text: "Only use this if you know what you are doing!",
      has_tooltip: true,
      css_classes: ["flat"],
      valign: Gtk.Align.CENTER,
    });
    // Keep tooltip visible when button is clicked
    commandInfoButton.connect("clicked", (button) => {
      button.set_tooltip_text(button.get_tooltip_text());
      return true; // Stop event propagation
    });
    const commandEntry = new Gtk.Entry({
      text: settings.get_string("left-custom-command"),
      hexpand: true,
      placeholder_text: "Command or script",
      valign: Gtk.Align.CENTER,
    });
    commandEntry.connect("changed", () =>
      settings.set_string("left-custom-command", commandEntry.get_text()),
    );
    commandRow.add_suffix(commandInfoButton);
    commandRow.add_suffix(commandEntry);
    iconGroup.add(commandRow);

    // Website
    const websiteRow = new Adw.ActionRow({ title: "Website URL" });
    const websiteEntry = new Gtk.Entry({
      text: settings.get_string("left-custom-website"),
      hexpand: true,
      placeholder_text: "www.example.com",
      valign: Gtk.Align.CENTER,
    });
    websiteEntry.connect("changed", () =>
      settings.set_string("left-custom-website", websiteEntry.get_text()),
    );
    websiteRow.add_suffix(websiteEntry);
    iconGroup.add(websiteRow);

    // Folder
    const folderRow = new Adw.ActionRow({ title: "Folder Path" });
    const folderEntry = new Gtk.Entry({
      text: toDisplayPath(settings.get_string("left-custom-folder")),
      hexpand: true,
      placeholder_text: "~/",
      valign: Gtk.Align.CENTER,
    });
    const saveFolderEntry = () => {
      const absolute = toAbsolutePath(folderEntry.get_text());
      settings.set_string("left-custom-folder", absolute);
      folderEntry.set_text(toDisplayPath(absolute));
    };
    folderEntry.connect("activate", saveFolderEntry);
    folderEntry.connect("notify::has-focus", (entry) => {
      if (!entry.has_focus) saveFolderEntry();
    });
    const folderButton = new Gtk.Button({
      icon_name: "folder-open-symbolic",
      has_tooltip: true,
      tooltip_text: "Browse for folder",
      css_classes: ["raised"],
      valign: Gtk.Align.CENTER,
    });
    folderButton.connect(
      "clicked",
      makeFolderChooserHandler(folderEntry, "left-custom-folder"),
    );
    folderRow.add_suffix(folderEntry);
    folderRow.add_suffix(folderButton);
    iconGroup.add(folderRow);

    // === ICON SETTINGS (CONTINUED) ===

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
      settings.get_int("background-opacity");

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

    // Show the chosen action's field, and grey out icon settings when hidden
    const updateActionUi = () => {
      const sel = actionCombo.get_selected();
      appRow.set_visible(sel === 6);
      commandRow.set_visible(sel === 7);
      websiteRow.set_visible(sel === 8);
      folderRow.set_visible(sel === 9);

      const iconShown = sel !== OPTION_NO_ICON;
      iconPathRow.set_sensitive(iconShown);
      positionRow.set_sensitive(iconShown);
      iconOrderRow.set_sensitive(iconShown);
      sizePaddingBgGroup.set_sensitive(iconShown);
      clickCooldownGroup.set_sensitive(iconShown);
    };
    actionCombo.connect("notify::selected", () => {
      settings.set_int("left-click-action", actionCombo.get_selected());
      updateActionUi();
    });
    updateActionUi();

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

      const resetKey = (key) =>
        settings.settings_schema.get_key(key).get_default_value();

      const defAction = resetKey("left-click-action");
      settings.set_value("left-click-action", defAction);
      actionCombo.set_selected(defAction.unpack());

      const defApp = resetKey("left-click-app");
      settings.set_value("left-click-app", defApp);
      appEntry.set_text(toDisplayPath(defApp.unpack()));

      const defCommand = resetKey("left-custom-command");
      settings.set_value("left-custom-command", defCommand);
      commandEntry.set_text(defCommand.unpack());

      const defWebsite = resetKey("left-custom-website");
      settings.set_value("left-custom-website", defWebsite);
      websiteEntry.set_text(defWebsite.unpack());

      const defFolder = resetKey("left-custom-folder");
      settings.set_value("left-custom-folder", defFolder);
      folderEntry.set_text(toDisplayPath(defFolder.unpack()));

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
