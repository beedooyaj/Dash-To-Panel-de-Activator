Dash-To-Panel (de)activator

A GNOME Shell extension for switching between Dash to Panel and the Ubuntu Dock.

Features
Toggle between Dash to Panel and Ubuntu Dock from the top panel.
Customizable panel icon, position and size.
Configurable left-click and right-click actions.
Support for launching applications, commands, websites and folders.
Built-in Adwaita application grid icon.
Requirements
GNOME Shell 46
Dash to Panel
Ubuntu Dock
Installation

Clone the repository:

bash
git clone https://github.com/beedooyaj/Dash-To-Panel-de-Activator.git


Install the extension using the provided packaging script or copy it to your local GNOME Shell extensions directory.

Credits and licensing

Derived from the original and highly recommended Top Panel Logo GNOME Shell extension by jmpegi, with substantial modifications by beedooyaj.

The bundled default application icon comes from the GNOME Adwaita icon theme.

See LICENSE and LICENSES/ for licensing information.

## Credits and licensing

### Adwaita application-grid icon

The bundled application-grid icon is derived from the GNOME Adwaita Icon Theme.

- Original project: GNOME Project
- Original filename: view-app-grid-symbolic.svg
- Source: https://raw.githubusercontent.com/GNOME/adwaita-icon-theme/2066120e58cf17939ac337dccfc1b67047dd19e3/Adwaita/symbolic/actions/view-app-grid-symbolic.svg
- Source revision: 2066120e58cf17939ac337dccfc1b67047dd19e3
- Attribution: GNOME Project (https://www.gnome.org/)
- License: Creative Commons Attribution-ShareAlike 3.0 United States (CC BY-SA 3.0 US).

### Licenses

The extension is distributed under the GNU General Public License version 3 or later (GPL-3.0-or-later).

The bundled Adwaita icon is distributed under CC BY-SA 3.0 US.

The complete license texts are provided in the LICENSES directory.

## INSTALLATION AND SESSION RELOAD / INSTALLATION ET RECONNEXION

### Français

Depuis une copie clonée du dépôt :

    bash package.sh
    gnome-extensions install dash-to-panel-de-activator@beedooyaj.github.com.shell-extension.zip
    gnome-extensions enable dash-to-panel-de-activator@beedooyaj.github.com

**Important :** après installation, si l'extension ne semble pas chargée correctement, fermez votre session GNOME puis ouvrez-la à nouveau DEUX FOIS avant de tester. En cas d'anomalie, notamment si Ubuntu Dock ne se réactive pas correctement quand vous utilisez le bouton de bascule que l'extension vous apporte, allez dans votre gestionnaire d'extensions, activez manuelement Ubuntu Dock, puis que ça semble bien fonctionner ou non, activez Dash To Panel qui désactivera sans faille Ubuntu Dock, suite à quoi vous pourrez constater le bon fonctionnement de vos docks et de la bascule qui vous est proposée ici.

### English

From a cloned copy of the repository:

    bash package.sh
    gnome-extensions install dash-to-panel-de-activator@beedooyaj.github.com.shell-extension.zip
    gnome-extensions enable dash-to-panel-de-activator@beedooyaj.github.com

**Important:** After installation, if the extension does not seem to be loading correctly, log out of GNOME and log back in TWO TIMES before testing. you encounter any issues—particularly if Ubuntu Dock does not reactivate properly when you use the toggle button provided by the extension—go to your extension manager, manually enable Ubuntu Dock, and then, regardless of whether it seems to be working properly or not, enable Dash To Panel, which will reliably disable Ubuntu Dock. After that, you’ll be able to verify that your docks and the toggle provided here are working properly.
