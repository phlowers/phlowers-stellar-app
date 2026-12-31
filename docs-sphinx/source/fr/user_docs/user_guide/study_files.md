---
html_theme.sidebar_secondary.remove: true
---

# Fichiers d'étude et de canton

Cette page explique ce que contiennent les fichiers exportés par {{app_name}} et ce que vous voyez lorsque vous les importez de nouveau, éventuellement dans une autre version de l'application.

## Formats de fichier

| Fichier | Contenu |
|---|---|
| `.stsd` | Une étude complète, en JSON lisible |
| `.clst` | La même étude, dans un fichier encodé (non lisible directement) |
| `.stsec` | Un seul canton, avec ses coordonnées s'il en a |

Chaque fichier enregistre la version du modèle de données avec lequel il a été écrit. À l'import, {{app_name}} s'en sert pour savoir comment lire le fichier.

## Import d'un fichier récent

Un fichier écrit par la même version de l'application, ou par une version proche, s'importe sans message. Les données sont complétées si certains champs manquent.

## Import d'un fichier ancien

Un fichier écrit avant la mise en place de la version (exports anciens, fichier `.json` de canton, `.stsec` de version 1) est converti à l'import. {{app_name}} affiche alors le message :

> Ce fichier a été créé avec une version plus ancienne de Stellar. Il a été converti ; les données de géolocalisation ont été supprimées et doivent être saisies ou importées de nouveau.

```{note}
La géolocalisation des cantons est toujours supprimée pour ces fichiers, car ses valeurs ne suivent pas la convention actuelle. Les autres données sont conservées. Saisissez ou importez de nouveau la géolocalisation après l'import.
```

## Import d'un fichier plus récent

Un fichier écrit par une version de {{app_name}} plus récente que la vôtre est importé sans conversion, et {{app_name}} affiche l'avertissement :

> Ce fichier a été créé avec une version plus récente de Stellar (version de données X, cette application prend en charge jusqu'à la version Y). Certaines données peuvent être ignorées ou incorrectes. Mettez l'application à jour pour l'importer complètement.

Les données que votre version ne connaît pas sont conservées et réapparaissent si vous exportez de nouveau le fichier : l'export ne rétrograde pas la version du fichier. Pour travailler complètement sur ces données, mettez l'application à jour.

## Fichier refusé

Un fichier d'étude dont l'en-tête est incomplet ou invalide (version absente ou qui n'est pas un nombre entier, étude absente) est refusé avec un message d'erreur, au lieu d'être lu de travers. Dans ce cas, exportez de nouveau l'étude depuis l'application qui l'a créée.

## Remplacement d'une étude existante

Si l'étude importée a le même identifiant qu'une étude déjà présente, {{app_name}} demande s'il faut la remplacer. Le remplacement est effectué en une seule écriture : si elle échoue, l'étude existante reste inchangée.
