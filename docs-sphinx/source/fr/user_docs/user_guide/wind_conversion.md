# Conversion vitesse / pression

## Objectif

L'outil **Conversion vitesse / pression** convertit une rafale de vent mesurée par Météo France en
rase campagne en :

- **vitesse « ingénierie »** du vent, moyennée sur 10 minutes en rase campagne ;
- **pression sur les câbles**.

Aucune étude n'est nécessaire : l'outil fonctionne seul, à partir des valeurs saisies dans le
formulaire.

:::{note}
Le moteur de calcul n'est pas encore livré. En attendant, l'outil renvoie toujours les mêmes valeurs
provisoires (8,1 m/s et 90 Pa), quelles que soient les valeurs saisies dans le formulaire.
:::

---

## Accès

1. Ouvrez la page **Outils** depuis le menu principal.
2. Sur la carte **Conversion vitesse / pression**, cliquez sur **Ouvrir**.

L'outil s'ouvre dans une fenêtre au-dessus de la page. Fermez-la avec la croix de la fenêtre ou la
touche **Échap** pour reprendre votre travail. Un clic en dehors de la fenêtre ne la ferme pas.

---

## Description des champs

Tous les champs sont obligatoires.

### Rafale « Météo France » mesurée en rase campagne

La rafale mesurée en rase campagne, en km/h. Un nombre entier compris entre **0** et **300**. Le
champ est vide par défaut. Le lien **Météo France**, au-dessus du champ, ouvre le site de Météo
France dans un nouvel onglet.

### Incidence du vent / câble (90 = Perpendiculaire)

L'angle entre le vent et le câble, en degrés. Un nombre entier compris entre **0** et **90**. Le
champ est vide par défaut. Le schéma à droite du formulaire illustre l'angle : il est identique
quelle que soit la valeur saisie.

### Rugosité du terrain

La catégorie de rugosité du terrain, parmi 5 valeurs. Aucune n'est sélectionnée par défaut.

- 0 - Mer, zone côtière, lac ou plan d'eau
- II - Rase campagne
- IIIa - Campagne avec haies, vignoble, bocage ou habitat dispersés
- IIIb - Zone urbaine ou industrielle, bocage dense ou verger
- IV - Ville avec bâtiments, forêt

### Hauteur totale du support le plus haut de la zone étudiée

La hauteur du support le plus haut, en mètres. Un nombre compris entre **0** et **200**, avec jusqu'à
**2 décimales**. Le champ est vide par défaut.

### Tension de construction

**225 / 400 KV** (par défaut) ou **63 / 90 KV**.

### Coefficient de force

**Vents forts (tempête)** ou **Vents faibles (conditions travaux)** (par défaut).

### Schéma

Le schéma montre le câble, le sens du vent, l'incidence et la normale au câble. Ses textes suivent la
langue de l'application.

---

## Calculer

Le bouton **Calculer** reste indisponible tant que tous les champs ne sont pas renseignés avec des
valeurs valides et que le moteur de calcul est chargé (quelques secondes après le démarrage de
l'application). Un message sous un champ indique la borne non respectée.

Cliquez sur **Calculer** : le formulaire est verrouillé pendant le calcul, puis les résultats
s'affichent dans la même fenêtre. Si le calcul échoue, un message d'erreur s'affiche et aucun
résultat n'est montré.

---

## Résultats

Le cadre **Résultats** n'apparaît qu'après un calcul réussi. Il est masqué de nouveau dès qu'un champ
du formulaire change : cliquez de nouveau sur **Calculer** pour le mettre à jour.

### Vitesse « ingénierie » moyennée sur 10 minutes en rase campagne

En m/s, avec 1 décimale.

### Pression sur les câbles

En Pa, sans décimale.

### Commentaire

Un texte libre d'au plus **1000 caractères**, vide par défaut, destiné au rapport. Le compteur sous
le champ indique le nombre de caractères saisis sur 1000. Saisir un commentaire ne masque pas les
résultats.

### Rapport

Le bouton **Rapport**, en bas à droite du cadre **Résultats**, n'est pas encore disponible.

---

## Parcours type

1. Ouvrez l'outil depuis **Outils** → **Conversion vitesse / pression**.
2. Renseignez la rafale, l'incidence du vent, la rugosité du terrain et la hauteur du support le plus
   haut.
3. Vérifiez la tension de construction et le coefficient de force.
4. Cliquez sur **Calculer** et lisez les résultats.
5. Fermez la fenêtre pour reprendre votre travail.
