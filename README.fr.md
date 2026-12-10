# Dash-To-Panel (de)activator

[English](README.md)

Basculez facilement de Dash to Panel à l'Ubuntu Dock natif, et inversement, via une icône dans votre panneau.

## Pourquoi en auriez-vous besoin ?

Sur plusieurs versions d'Ubuntu, désactiver Dash to Panel dans le gestionnaire d'extensions ne réactive pas toujours correctement Ubuntu Dock. Cette extension assure la bascule, elle apporte pour cela un bouton « Switch » dans ses préférences, et une icône dans votre panneau supérieur (haut) ou inférieur (bas), un clic gauche dessus vous servira aussi au quotidien à ouvrir la grille des applications (« Apps Grid »).

## Compatibilité

- Ubuntu 24.04, GNOME Shell 46, Wayland.
- [Dash to Panel](https://github.com/home-sweet-gnome/dash-to-panel) doit être installé. Ubuntu Dock est fourni avec Ubuntu.

## Installation

Depuis un clone de ce dépôt :

```
bash package.sh
gnome-extensions install --force dash-to-panel-de-activator@beedooyaj.github.com.shell-extension.zip
```

Puis **fermez et rouvrez votre session** : sous Ubuntu, GNOME ne charge typiquement les extensions nouvellement installées qu'après une déconnexion et reconnexion de session (ou redémarrage). Ensuite, activez manuellement Dash To Panel (de)Activator dans votre gestionnaire d'extensions, ou par la commande :

```
gnome-extensions enable dash-to-panel-de-activator@beedooyaj.github.com
```

## Utilisation

- Dash To Panel (de)Activator place par défaut, vers la droite de votre panneau, une icône facultative personnalisable 𓃑 qui apporte deux fonctions :
  - un clic gauche, utile au quotidien, affiche par défaut la grille des applications (« Apps Grid »).
  - le menu contextuel du clic droit permet de passer sans incident de Dash to Panel à Ubuntu Dock, et inversement. Cette bascule prend une à deux secondes.
- Le menu « Hide icon or chosen action » des préférences permet de choisir une autre action pour son clic gauche : afficher la vue d'ensemble, masquer les fenêtres visibles, ouvrir le moniteur système, lancer une application, exécuter une commande personnalisée, ouvrir un site web ou un dossier, ou même ne rien faire, mais aussi de ne pas garder l'icône dans votre panneau ;
- Le bouton « Switch » du menu des préférences de l'extension propose lui aussi cette bascule. Si vous choisissez « No icon » dans le menu « Hide icon or chosen action », ce bouton Switch deviendra votre moyen unique de basculer en évitant les déficiences d'Ubuntu Dock que l'extension compense.
- Autres options des préférences : icône, taille, position (gauche, centre, droite) et ajustements de l'ordre dans le panneau, arrière-plan.

Prochainement, de nouvelles options encore en chantier permettront d'inverser les actions du clic gauche et du clic droit, et deux nouvelles entrées dans le menu contextuel : l'une pour accéder directement aux préférences de l'extension, l'autre pour accéder au gestionnaire des extensions.

## Dépannage

- Si l'extension n'apparaît pas après l'installation : fermez et rouvrez votre session.
- Si une extension, notamment Ubuntu Dock, est en erreur (croix rouge dans le gestionnaire d'extensions, ou notification) : svp notez vos constats, informez-moi de votre mieux, fermez et rouvrez votre session, puis réessayez.
- En cas d'anomalie dans le gestionnaire d'extensions : pareillement, svp notez vos constats et informez-moi de votre mieux, puis déconnectez et reconnectez simplement votre session.

## Pour les devs

- `bash package.sh` fabrique le zip et vérifie son contenu. `gnome-extensions install` compile le schéma des réglages.
- Si vous copiez le dossier au lieu d'installer le zip, lancez `glib-compile-schemas schemas/` dedans. Le schéma compilé n'est pas suivi par git.
- Si vous créez un fork, svp changez l'`uuid` dans `metadata.json` (et dans `package.sh`) ainsi que l'identifiant du schéma des réglages, pour ne pas entrer en conflit avec cette extension-ci.
- N'hésitez pas à me contacter.

## Support sans urgence

Écrivez-moi avec patience svp, car le délai de réponse peut atteindre jusqu'à un mois d'attente. Merci d'avance !
beedooyaj@proton.me

## Crédits et licences

- Dérivée de l'excellente extension [Top Panel Logo](https://github.com/jmpegi/top-panel-logo) de jmpegi, avec des modifications substantielles de beedooyaj.
- Conçue en complément de l'excellent [Dash to Panel](https://github.com/home-sweet-gnome/dash-to-panel) de jderose9 et de ses contributeurs. Elle n'en reprend aucun code et n'est pas affiliée à ce projet.
- L'icône fournie `adwaita-view-app-grid-symbolic.svg` provient du thème d'icônes Adwaita du projet GNOME (`view-app-grid-symbolic.svg`, révision `2066120e58cf17939ac337dccfc1b67047dd19e3`, <https://www.gnome.org/>), sous licence CC BY-SA 3.0 US.
- L'extension est distribuée sous licence GNU GPL version 3 ou ultérieure : le texte complet est dans le fichier `GPL-3.0-or-later` à la racine de ce dépôt. Le fichier `CC-BY-SA-3.0-US` est l'avis de licence qui accompagne l'icône Adwaita ; le texte juridique complet est sur <https://creativecommons.org/licenses/by-sa/3.0/>.
