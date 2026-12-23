# Rétrospective 2026

La page `/retro/` (et `/en/retro/`) est servie par GitHub Pages comme le reste du site. Ce dossier contient ce qu'une page statique ne peut pas faire : le Worker Cloudflare qui connecte les joueurs avec Discord, et le script qui calcule leurs chiffres.

## Confidentialité

- `GET /api/retro/me` renvoie la rétrospective du compte Discord connecté, jamais une autre : aucun identifiant n'est accepté dans la requête.
- La session est signée : la modifier la rend invalide. Le jeton Discord n'est pas conservé, et seul l'accès `identify` est demandé.
- Les chiffres sont rangés sous une clé dérivée du compte par HMAC, pas sous l'identifiant Discord.
- L'image à partager est dessinée dans le navigateur du joueur. Il n'existe pas de page publique par joueur.
- `out/` contient les chiffres de tout le monde : ce dossier est ignoré par Git, à supprimer après l'envoi.

## Tester

```bash
npm install
npm test
```

Pour ouvrir le site avec l'API sur http://localhost:8787, créer `.dev.vars` avec `RETRO_SECRET` et `DISCORD_CLIENT_SECRET`, puis :

```bash
(cd .. && bundle exec jekyll build) && npm run dev
```

http://localhost:8787/retro/?demo ouvre la page avec des chiffres inventés, sans compte.

## Mettre en ligne

1. `npx wrangler login`, puis `npx wrangler kv namespace create RETRO`, et reporter l'identifiant obtenu dans `wrangler.toml`.
2. Donner les secrets au Worker : `npx wrangler secret put DISCORD_CLIENT_SECRET` et `npx wrangler secret put RETRO_SECRET` (par exemple le résultat de `openssl rand -hex 32`, à garder pour l'étape 3).
3. Calculer les chiffres, avec un compte en lecture seule et à une heure creuse : `DATABASE_URL=… RETRO_SECRET=… npm run data`.
4. Les envoyer : `npx wrangler kv bulk put out/retro.json --binding RETRO --env="" --remote`, puis supprimer `out/`. Les fiches sont regroupées en 64 paquets pour tenir dans les 1 000 écritures par jour de l'offre gratuite. Une fois l'opération terminée, effacer les chiffres avec `npx wrangler kv namespace delete`.
5. `npm run deploy`, puis fusionner la branche du site.

Les étapes 3 et 4 peuvent être rejouées : les nouveaux chiffres remplacent les anciens.

## Après une mise à jour du jeu

`npm run names -- <dépôt Crownicles>` recopie les noms des lieux, boss, objets et familiers.
