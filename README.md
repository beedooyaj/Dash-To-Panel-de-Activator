# Dash-To-Panel (de)activator

[Français](README.fr.md)

Easily switch from Dash to Panel to the native Ubuntu Dock, and back, with an icon in your panel.

## Why would you need it?

On several versions of Ubuntu, turning Dash to Panel off in the Extensions manager does not always bring Ubuntu Dock back properly. This extension handles the switch. To do so it provides a "Switch" button in its preferences and an icon in your top (upper) or bottom (lower) panel; a left click on it will also serve you every day to open the Apps Grid.

## Compatibility

- Ubuntu 24.04, GNOME Shell 46, Wayland.
- [Dash to Panel](https://github.com/home-sweet-gnome/dash-to-panel) must be installed. Ubuntu Dock comes with Ubuntu.

## Installation

From a clone of this repository:

```
bash package.sh
gnome-extensions install --force dash-to-panel-de-activator@beedooyaj.github.com.shell-extension.zip
```

Then **log out and log back in**: under Ubuntu, GNOME typically only loads newly installed extensions after logging out and back in (or restarting). After that, enable Dash To Panel (de)Activator manually in your Extensions manager, or with this command:

```
gnome-extensions enable dash-to-panel-de-activator@beedooyaj.github.com
```

## Usage

- By default, Dash To Panel (de)Activator places an optional, customizable icon 𓃑 towards the right of your panel. It brings two functions:
  - a left click, handy every day, shows the Apps Grid by default.
  - the right-click context menu lets you switch from Dash to Panel to Ubuntu Dock, and back, without incident. The switch takes a second or two.
- In the extension's preferences, the "Hide icon or chosen action" menu lets you choose another action for its left click: show the Overview, hide the visible windows, open the system monitor, launch an app, run a custom command, open a website or a folder, or even do nothing. It also lets you remove the icon from your panel.
- The "Switch" button in the extension's preferences offers the same switch. If you choose "No icon" in the "Hide icon or chosen action" menu, this Switch button becomes your only way to switch, still avoiding the Ubuntu Dock shortcomings that the extension makes up for.
- Other preferences: icon, size, position (left, centre, right) and order adjustments within the panel, background.

Coming soon: new options, still under construction, will let you swap the actions of the left and right clicks, and add two entries to the context menu: one to open the extension's preferences directly, the other to open the Extensions manager.

## Troubleshooting

- If the extension does not appear after installation: log out and back in.
- If an extension, notably Ubuntu Dock, is in an error state (red cross in the Extensions manager, or a notification): please note what you observe, tell me as best you can, log out and back in, then try again.
- For any anomaly in the Extensions manager: likewise, please note what you observe and tell me as best you can, then simply log out and back in.

## For developers

- `bash package.sh` builds the zip and checks its content. `gnome-extensions install` compiles the settings schema.
- If you copy the folder instead of installing the zip, run `glib-compile-schemas schemas/` in it. The compiled schema is not tracked in git.
- If you fork this project, please change the `uuid` in `metadata.json` (and in `package.sh`) and the settings schema id, so that it does not conflict with this extension.
- Feel free to contact me.

## Support, without urgency

Please write to me with patience: my reply may take up to a month. Thank you in advance!
beedooyaj@proton.me

## Credits and licences

- Derived from the excellent [Top Panel Logo](https://github.com/jmpegi/top-panel-logo) by jmpegi, with substantial modifications by beedooyaj.
- Made to complement the excellent [Dash to Panel](https://github.com/home-sweet-gnome/dash-to-panel) by jderose9 and its contributors. It contains none of its code and is not affiliated with that project.
- The bundled icon `adwaita-view-app-grid-symbolic.svg` comes from the GNOME Project's Adwaita icon theme (`view-app-grid-symbolic.svg`, revision `2066120e58cf17939ac337dccfc1b67047dd19e3`, <https://www.gnome.org/>), under CC BY-SA 3.0 US.
- The extension is distributed under the GNU GPL version 3 or later: the full text is in the file `GPL-3.0-or-later` at the root of this repository. The file `CC-BY-SA-3.0-US` is the licence notice that accompanies the Adwaita icon; the full legal text is at <https://creativecommons.org/licenses/by-sa/3.0/>.
