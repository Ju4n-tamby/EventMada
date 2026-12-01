# EventMada — Liste des fonctionnalités

Application mobile (Ionic Vue, Capacitor) de découverte et de gestion d'événements, avec Firebase (Authentication, Firestore) en backend.

---

## 1. Connexion et inscription

Les utilisateurs se connectent ou s'inscrivent avec une adresse e-mail et un mot de passe (Firebase Authentication).

- Un seul formulaire permet de basculer entre connexion et inscription.
- À l'inscription, un profil `users/{uid}` est créé dans Firestore (nom d'utilisateur, e-mail, date de création, préférences).
- Les erreurs et les réussites sont signalées par des messages (toasts) en français.
- Les pages de l'application sont protégées : sans connexion, l'utilisateur est redirigé vers la page de connexion.

## 2. Gestion des événements (CRUD)

Les utilisateurs peuvent **créer, consulter, modifier et supprimer** des événements. Seul l'organisateur peut modifier ou supprimer ses propres événements.

Chaque événement contient :

- un titre et une description ;
- une affiche (image) ;
- une date et une heure ;
- un lieu ;
- une catégorie (concert, sport, culture, étudiant, etc.) ;
- un **type** :
  - **ouvert** : visible par tous, inscription libre ;
  - **fermé** : accessible uniquement aux personnes invitées (par e-mail ou par code) ;
- une **limite de participants** ;
- l'organisateur.

Vues disponibles :

- **liste** des événements à venir, avec filtre par catégorie ;
- **fiche** détaillée d'un événement ;
- **« Mes événements »** : événements que l'utilisateur a créés et événements auxquels il est inscrit.

## 3. Préférences utilisateur

Les utilisateurs gèrent leurs préférences en deux parties :

- **Paramètres de l'application** : thème (clair, sombre ou automatique) et activation ou désactivation des notifications.
- **Catégories d'événements favorites** : l'utilisateur choisit les thèmes qui l'intéressent et peut les modifier à tout moment. Elles servent à filtrer la liste et à cibler les notifications.

## 4. Notifications

Les utilisateurs sont notifiés :

- **avant un événement** auquel ils participent (rappel programmé sur le téléphone, par exemple la veille) ;
- **à la réception d'une invitation** ;
- **lors d'une mise à jour importante** d'un événement suivi (modification de la date ou du lieu, annulation).

Les rappels sont des notifications locales (`@capacitor/local-notifications`). Les notifications envoyées par le serveur (push via Firebase Cloud Messaging) sont un complément si le temps le permet.

## 5. Fiche utilisateur

Chaque utilisateur dispose d'une fiche personnelle où il peut consulter et modifier ses informations (nom d'utilisateur, préférences) et se déconnecter.

## 6. Calendrier des événements

Les utilisateurs visualisent les événements dans un calendrier intégré : les jours qui comportent des événements sont mis en évidence, et un tap sur un jour affiche la liste des événements correspondants.

## 7. Participation et liste des participants

- Un utilisateur répond à un événement avec un statut : **je participe**, **peut-être** ou **je ne participe pas**.
- Le nombre de participants est comptabilisé et la **limite** est respectée : l'inscription est refusée lorsque l'événement est complet.
- Pour chaque événement, la **liste des participants** et leur statut est consultable.

## 8. Invitations

Un organisateur peut inviter d'autres personnes à un événement, en particulier à un événement fermé.

- **Par e-mail** : l'organisateur saisit l'adresse de l'invité. L'invitation est enregistrée dans l'application (statut : en attente, acceptée ou refusée). Quand l'invité se connecte avec cette adresse, il la retrouve dans **« Mes invitations »** et reçoit une notification. Aucun e-mail n'est envoyé : l'invitation est visible dans l'application.
- **Par lien ou par code** : l'organisateur partage un message contenant un **code d'invitation** (via WhatsApp, SMS, e-mail, etc., grâce à `@capacitor/share`). L'invité saisit le code dans « Rejoindre avec un code » pour accéder à l'événement.

## 9. Notes et avis

Les utilisateurs peuvent noter (1 à 5) et commenter les événements auxquels ils ont participé, une fois l'événement passé. La note moyenne est affichée sur la fiche de l'événement.

---

## Priorités de réalisation

| Priorité | Fonctionnalités |
|---|---|
| **1. Minimum du TP** | 1. Connexion et inscription · 2. CRUD des événements (liste, fiche, formulaire avec affiche) · 4. Notifications (rappels locaux) |
| **2. Application complète** | 7. Participation (je participe, limite) · 3. Préférences · 5. Fiche utilisateur · 8. Invitations (par e-mail et par code) |
| **3. Bonus** | 6. Calendrier · 7. Statuts détaillés des participants · 9. Notes et avis · 4. Notifications push (FCM) |

## Choix techniques

| Besoin | Solution |
|---|---|
| Authentification | Firebase Authentication (e-mail et mot de passe) |
| Base de données | Cloud Firestore |
| Images (affiches) | Cloudinary (URL stockée dans Firestore), car Firebase Storage demande le plan Blaze |
| Notifications locales | `@capacitor/local-notifications` |
| Notifications push (bonus) | Firebase Cloud Messaging et `@capacitor/push-notifications` |
| Partage des codes d'invitation | `@capacitor/share` |
| Livrable | Fichier APK (Capacitor et Android Studio) |

## Modèle de données (Firestore)

- `users/{uid}` : `username`, `email`, `created_at`, `preferences`
- `events/{id}` : `titre`, `description`, `date`, `lieu`, `categorie`, `type` (ouvert ou fermé), `limite`, `url_affiche`, `organisateur_id`, `code_invitation`
- `participations/{id}` : `event_id`, `user_id`, `username`, `statut`
- `invitations/{id}` : `event_id`, `email` (en minuscules), `organisateur_id`, `statut`
- `avis/{id}` : `event_id`, `user_id`, `note`, `commentaire`