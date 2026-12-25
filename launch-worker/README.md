# Prévenir de la sortie sur mobile

Le formulaire de l'accueil envoie l'adresse à `POST /api/launch`. Ce Worker Cloudflare la range dans une base D1, hébergée dans l'Union européenne, avec la langue de la page et la date. Rien d'autre n'est gardé.

## Engagement pris sur le site

Un seul message, à la sortie, puis toutes les adresses sont effacées (au plus tard le 31 décembre 2027). Une demande de retrait reçue à contact@crownicles.com est traitée à la main :

```bash
npx wrangler d1 execute crownicles-launch --env="" --remote --command "DELETE FROM subscribers WHERE email = '…'"
```

## Tester

```bash
npm install
npm test
```

Avec le site, sur http://localhost:8788 :

```bash
npx wrangler d1 execute crownicles-launch --env dev --local --file schema.sql
(cd .. && bundle exec jekyll build) && npm run dev
```

## Mettre en ligne

1. `npx wrangler d1 create crownicles-launch --jurisdiction eu`, puis reporter l'identifiant dans `wrangler.toml`.
2. `npx wrangler d1 execute crownicles-launch --env="" --remote --file schema.sql`
3. `npm run deploy`, puis fusionner la branche du site.

## Le jour de la sortie

1. Exporter les adresses dans `out/` (ignoré par Git) : `npx wrangler d1 export crownicles-launch --env="" --remote --output out/adresses.sql`.
2. Envoyer le message, dans la langue de chacun.
3. Effacer la base (`npx wrangler d1 delete crownicles-launch`) et `out/`, puis retirer le formulaire et ce Worker.
