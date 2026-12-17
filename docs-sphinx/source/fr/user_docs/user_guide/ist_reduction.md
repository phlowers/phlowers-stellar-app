# Réduction d'IST

## Objectif

Les points chauds (visite TIR) sont plus ou moins urgents à traiter (classes A et B). Pour gagner du
temps, il est possible de réduire l'IST d'une ligne pour passer de la classe A à la classe B. L'outil
**Réduction d'IST** donne directement la valeur d'IST réduit à fournir côté exploitation, pour
l'hiver, l'intersaison et l'été.

Aucune étude n'est nécessaire : l'outil fonctionne seul, à partir d'un câble du catalogue et des
valeurs saisies dans le formulaire.

:::{warning}
Ce calcul ne concerne que les manchons d'ancrage ou de jonction.
:::

:::{note}
Le moteur de calcul n'est pas encore livré. En attendant, l'outil renvoie toujours les mêmes valeurs
provisoires, quelles que soient les valeurs saisies dans le formulaire. Le cadre « Résultats » l'indique
par un avertissement.
:::

---

## Accès

1. Ouvrez la page **Outils** depuis le menu principal.
2. Sur la carte **Réduction d'IST**, cliquez sur **Ouvrir**.

L'outil s'ouvre dans une fenêtre au-dessus de la page. Fermez-la avec la croix de la fenêtre ou la
touche **Échap** pour reprendre votre travail. Un clic en dehors de la fenêtre ne la ferme pas.

---

## Description des champs

### Nom du câble

Obligatoire. Le câble, choisi dans le catalogue. Saisissez du texte dans la liste pour la filtrer.
Aucun n'est sélectionné par défaut.

### Liaison - ADR et LIT - ADR

Facultatifs. Choisissez une liaison et une LIT du catalogue, et effacez-les avec la croix du champ.
Elles ne modifient pas le calcul.

### Rapport STH : courant lors de la visite

Obligatoire. Le courant mesuré lors de la visite, dans un seul câble, en A. Un nombre entier compris
entre **0** et **4000**.

### Rapport STH : delta de température mesuré

Obligatoire. Le delta de température mesuré, en °C. Un nombre compris entre **-300** et **300**, avec
jusqu'à **2 décimales**.

### Limite thermique du matériel

Obligatoire. **100** par défaut.

### Vent perpendiculaire au câble

En m/s. Un nombre compris entre **0** et **20**, avec jusqu'à **1 décimale**. **0,6** par défaut.

### Température extérieure

Une valeur par saison, en °C, avec sa valeur par défaut affichée sous le champ :

- **Hiver** : un nombre compris entre **0** et **250**, avec jusqu'à 2 décimales. **10** par défaut.
- **Intersaison** : un nombre entier compris entre **-50** et **99**. **20** par défaut.
- **Été** : un nombre entier compris entre **-50** et **99**. **30** par défaut.

### Flux solaire

Un nombre entier par saison, compris entre **0** et **1500**, en W/m² : par défaut **400** en hiver,
**600** en intersaison, **30** en été.

---

## Calculer

Le bouton **Calculer** reste indisponible tant que tous les champs obligatoires ne sont pas renseignés
avec des valeurs valides et que le moteur de calcul n'est pas chargé (quelques secondes après le
démarrage de l'application). Un message sous un champ indique la borne non respectée.

Cliquez sur **Calculer** : le formulaire est verrouillé pendant le calcul, puis les résultats
s'affichent dans la même fenêtre. Si le calcul échoue, un message d'erreur s'affiche et aucun
résultat n'est montré.

---

## Résultats

Le cadre **Résultats** n'apparaît qu'après un calcul réussi. Il est masqué de nouveau dès qu'un champ
du formulaire change : cliquez de nouveau sur **Calculer** pour le mettre à jour.

Il affiche la **valeur de l'IST réduit pour ne pas dépasser la limite matériel**, en A et arrondie à
l'entier, pour l'**hiver**, l'**intersaison** et l'**été**.

### Commentaire

Un texte libre d'au plus **1000 caractères**, vide par défaut, destiné au rapport. Le compteur sous
le champ indique le nombre de caractères saisis sur 1000. Saisir un commentaire ne masque pas les
résultats.

### Rapport

Le bouton **Rapport** n'est pas encore disponible.

---

## Parcours type

1. Ouvrez l'outil depuis **Outils** → **Réduction d'IST**.
2. Choisissez le câble, et la liaison et la LIT si utile.
3. Renseignez le courant et le delta de température du rapport STH, et vérifiez la limite thermique.
4. Vérifiez le vent, les températures extérieures et les flux solaires des trois saisons.
5. Cliquez sur **Calculer** et lisez les trois valeurs.
6. Fermez la fenêtre pour reprendre votre travail.
