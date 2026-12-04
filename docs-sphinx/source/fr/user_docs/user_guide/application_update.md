---
html_theme.sidebar_secondary.remove: true
---

# Mise à jour de l'application

Cette page explique comment {{app_name}} se met à jour et comment vos données utilisateur sont préservées.

## Éléments mis à jour

Lorsqu'une nouvelle version est déployée, l'application met à jour :

- les fichiers de l'application (HTML, JavaScript, CSS)
- les ressources statiques listées dans le manifeste
- les fichiers CSV du catalogue (lignes, câbles, chaînes, maintenance, attaches, types d'obstacles)

## Éléments préservés

Vos études ne sont pas supprimées lors d'une mise à jour normale.

- les études utilisateur restent dans IndexedDB
- seules les tables du catalogue sont resynchronisées si nécessaire

## Fonctionnement des mises à jour

1. Le *Service Worker* détecte une nouvelle version du manifeste.
2. Les fichiers de l'application sont téléchargés et remplacés dans le cache de l'application.
3. L'application compare les empreintes des fichiers CSV.
4. Seuls les catalogues dont le CSV a changé sont réimportés.

Cette approche réduit le trafic réseau, améliore les performances de démarrage et évite les réimportations inutiles.

## Données de référence au démarrage

Lorsque des données de référence doivent être téléchargées avant de pouvoir travailler (au premier démarrage, ou
quand une nouvelle version apporte un catalogue jamais téléchargé), {{app_name}} affiche **Mise à jour des données de
référence** avec une barre de progression, puis s'ouvre.

Si la vérification des données de référence prend un moment, {{app_name}} affiche d'abord **Vérification des
données de référence**.

Si le téléchargement ne répond plus pendant 30 secondes, {{app_name}} s'ouvre quand même et affiche un avertissement
indiquant les données qui n'ont pas pu être mises à jour. Il réessaie au démarrage suivant.

## Quand intervenir

Dans la plupart des cas, les mises à jour sont automatiques.

Un message de notification peut s'afficher lorsqu'une nouvelle version est disponible. Dans ce cas :

1. Cliquez sur le bouton de mise à jour.
2. Attendez le message de confirmation.
3. Rechargez la page si nécessaire.

## Bonnes pratiques

- Gardez un seul onglet {{app_name}} principal ouvert pendant la mise à jour.
- Évitez d'effectuer plusieurs rechargements de page consécutifs.
- Si une deuxième fenêtre {{app_name}} reste blanche au démarrage, une autre fenêtre est en train de mettre à jour les
  données de référence : la deuxième fenêtre s'ouvre dès que cette mise à jour se termine.
- Si vous êtes hors ligne, reconnectez-vous puis rechargez la page.

## Dépannage

Si vous voyez toujours une ancienne interface après le déploiement :

1. Fermez tous les onglets {{app_name}} ouverts.
2. Rouvrez l'application.
3. Effectuez un rechargement complet du navigateur.

Si le problème persiste, contactez le support en indiquant :

- la version affichée dans l'interface
- la date et l'heure
- le nom et la version du navigateur
