# Desktop Backend

Backend Node.js/Express avec SQLite pour signup/login d'une application desktop.

## Factures

`POST /api/invoices/addInvoice`

Le backend calcule automatiquement la TVA fixe de 19%, les remises par produit,
le total HT/TTC, le timbre fiscal pour les paiements en especes, puis diminue le
stock valide.

```json
{
  "business_id": 1,
  "client_id": 1,
  "payment_type": "espece",
  "payment_status": "paye",
  "sale_type": "commande",
  "delivery_status": "livraison",
  "items": [
    {
      "product_id": 1,
      "quantity": 2,
      "discount_percent": 10
    }
  ]
}
```

Valeurs acceptees :

- `payment_type`: `tpe`, `cheque`, `espece`
- `payment_status`: `paye`, `pas_encore`
- `sale_type`: `normale`, `commande`
- `delivery_status`: `livraison`, `enlevement`

Pour une vente `normale`, le backend force `delivery_status` a `enlevement`.

Autres routes :

- `GET /api/invoices/getAllInvoices`
- `GET /api/invoices/:id`

## Installation

```bash
npm install
cp .env.example .env
npm run dev
```

Si `cp` ne marche pas sur Windows PowerShell :

```powershell
Copy-Item .env.example .env
```

## Signup

`POST /api/auth/signup`

Envoyer en `multipart/form-data` :

- `business_name`
- `activity`
- `city`
- `phone`
- `email`
- `password`
- `profile_photo` fichier image optionnel

Pour la photo, le backend accepte aussi les noms de champs suivants si ton front
les utilise deja : `profilePhoto`, `photo`, `image`, `profile_image`.

Exemple curl :

```bash
curl -X POST http://localhost:5000/api/auth/signup \
  -F "business_name=My Business" \
  -F "activity=Commerce" \
  -F "city=Alger" \
  -F "phone=0555000000" \
  -F "email=test@example.com" \
  -F "password=secret123" \
  -F "profile_photo=@./profile-photo.png"
```

## Login

`POST /api/auth/login`

Envoyer en JSON :

```json
{
  "email": "test@example.com",
  "password": "secret123"
}
```

La réponse retourne un `token` JWT et les informations du business sans le mot de passe.
