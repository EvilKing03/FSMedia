# Supabase — Setup Admin Panel

Exécute ces requêtes dans **Supabase → SQL Editor → New query**.

---

## 1. Table `products`

```sql
create table if not exists public.products (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  category        text not null default 'gaming',
  category_label  text,
  price           text not null,
  price_label     text,
  hint            text,
  badge           text,
  badge_type      text,
  image_url       text,
  specs           jsonb default '{}',
  contact_subject text,
  cta_label       text default 'Commander',
  sort_order      integer default 0,
  created_at      timestamptz default now()
);
```

---

## 2. Table `admins`

```sql
create table if not exists public.admins (
  email text primary key
);

-- Ajoute ton email admin :
insert into public.admins (email) values ('fsmedia1713@gmail.com');
```

---

## 3. Row Level Security (RLS)

```sql
-- Fonction is_admin() — contourne la récursivité RLS
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins where email = auth.email()
  );
$$;

-- Activer RLS
alter table public.products enable row level security;
alter table public.admins    enable row level security;

-- Lecture publique des produits (site vitrine)
create policy "Public read products"
  on public.products for select
  using (true);

-- Écriture réservée aux admins
create policy "Admin insert products"
  on public.products for insert
  with check (public.is_admin());

create policy "Admin update products"
  on public.products for update
  using (public.is_admin());

create policy "Admin delete products"
  on public.products for delete
  using (public.is_admin());

-- Lecture de la table admins (pour vérifier son propre accès)
create policy "Admin read own row"
  on public.admins for select
  using (email = auth.email());
```

---

## 4. Storage bucket `product-images`

Dans **Supabase → Storage → New bucket** :
- Nom : `product-images`
- Public : **oui**

Puis dans **SQL Editor** :

```sql
-- Lecture publique
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

-- Politique upload (admins seulement)
create policy "Admin upload images"
  on storage.objects for insert
  with check (
    bucket_id = 'product-images'
    and exists (select 1 from public.admins where email = auth.email())
  );

-- Politique lecture publique
create policy "Public read images"
  on storage.objects for select
  using (bucket_id = 'product-images');
```

---

## 5. Import des produits existants

```sql
insert into public.products
  (name, category, category_label, price, price_label, hint, badge, badge_type, image_url, specs, contact_subject, cta_label, sort_order)
values
  (
    'Gaming entrée de gamme', 'gaming', 'Gaming', '600 €', null,
    'La machine idéale pour jouer en 1080p/1440p sans compromis.',
    'Nouveau', 'new', 'images/Gaming entrée de gamme.png',
    '{"CPU":"AMD Ryzen 5 5600X","GPU":"RTX 4060 8 Go","RAM":"16 Go DDR4 3200 MHz","SSD":"512 Go NVMe","Alim":"650W 80+ Bronze"}',
    'Gaming entrée de gamme', 'Commander', 0
  ),
  (
    'Gaming mid gamme', 'gaming', 'Gaming', '999 €', null,
    'La machine idéale pour jouer en 1080p/1440p sans compromis.',
    'Nouveau', 'new', 'images/Gaming mid gamme.png',
    '{"CPU":"AMD Ryzen 5 5600X","GPU":"RTX 4060 8 Go","RAM":"16 Go DDR4 3200 MHz","SSD":"512 Go NVMe","Alim":"650W 80+ Bronze"}',
    'Gaming mid gamme', 'Commander', 1
  ),
  (
    'Gaming haute gamme', 'gaming', 'Gaming', '1 499 €', null,
    'Performances 4K et ray tracing pour les joueurs exigeants.',
    'Populaire', 'new', 'images/Gaming haute gamme.png',
    '{"CPU":"Intel Core i7-13700K","GPU":"RTX 4070 Ti 12 Go","RAM":"32 Go DDR5 6000 MHz","SSD":"1 To NVMe Gen4","Alim":"850W 80+ Gold"}',
    'Gaming haute gamme', 'Commander', 2
  ),
  (
    'Bureautique', 'bureautique', 'Bureautique', '449 €', null,
    'Fluide et silencieux pour le travail quotidien et le multimédia.',
    null, null, 'images/Bureautique.png',
    '{"CPU":"Intel Core i5-12400","GPU":"Intel UHD 730 (intégré)","RAM":"16 Go DDR4","SSD":"256 Go NVMe","Alim":"400W 80+ Bronze"}',
    'Bureautique', 'Commander', 3
  ),
  (
    'Reconditionné', 'reconditionne', 'Reconditionné', '249 €', 'Reconditionné',
    'Testé, nettoyé et garanti 6 mois. Idéal pour un budget serré.',
    'Bon plan', 'promo', 'images/Reconditionné.png',
    '{"CPU":"Intel Core i5-8500","GPU":"GTX 1650 4 Go","RAM":"16 Go DDR4","SSD":"256 Go SSD","Garantie":"6 mois incluse"}',
    'Reconditionné', 'Réserver', 4
  ),
  (
    'Configuration Personnalisée', 'surmesure', 'Sur mesure', 'Sur devis', null,
    'Vous avez un besoin précis ? On construit exactement ce qu''il vous faut.',
    null, null, 'images/Surmesure.png',
    '{"Approche":"Budget et usages définis avec vous","Composants":"Sélectionnés sur mesure","Assemblage":"Complet avec tests","Livraison":"Sur place ou à domicile"}',
    'Sur mesure', 'Demander un devis', 5
  );
```

---

## 6. Accès à l'admin

Va sur `ton-site.com/admin.html` — connecte-toi avec l'email que tu as mis dans la table `admins`.

---

## 7. Table `reviews` (avis clients)

```sql
create table if not exists public.reviews (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  rating     integer not null check (rating between 1 and 5),
  comment    text,
  created_at timestamptz default now()
);

alter table public.reviews enable row level security;

-- Lecture publique (affichage sur la page d'accueil)
create policy "Public read reviews"
  on public.reviews for select
  using (true);

-- N'importe qui peut poster un avis (pas de compte requis)
create policy "Public insert reviews"
  on public.reviews for insert
  with check (
    char_length(name) between 1 and 60
    and (comment is null or char_length(comment) <= 500)
  );

-- Seuls les admins peuvent supprimer un avis
create policy "Admin delete reviews"
  on public.reviews for delete
  using (public.is_admin());
```

---

## 8. Tables `finance_transactions` et `finance_stock` (module Finance)

Les `id` sont en `text` (pas `uuid`) exprès : ça permet de réimporter tes anciennes données (le bouton "Exporter/Importer" du module Finance) sans perdre les liens entre une transaction et l'article de stock associé.

```sql
create table if not exists public.finance_transactions (
  id         text primary key default gen_random_uuid()::text,
  type       text not null check (type in ('in','out')),
  date       date not null,
  amount     numeric not null default 0,
  category   text,
  label      text not null,
  method     text,
  stock_link text,
  note       text,
  created_at timestamptz default now()
);

create table if not exists public.finance_stock (
  id              text primary key default gen_random_uuid()::text,
  name            text not null,
  category        text,
  quantity        integer not null default 0,
  buy_price       numeric not null default 0,
  sell_price      numeric not null default 0,
  alert_threshold integer default 1,
  note            text,
  created_at      timestamptz default now()
);

alter table public.finance_transactions enable row level security;
alter table public.finance_stock enable row level security;

-- Accès réservé aux admins (données privées de l'activité)
create policy "Admin all finance_transactions"
  on public.finance_transactions for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admin all finance_stock"
  on public.finance_stock for all
  using (public.is_admin())
  with check (public.is_admin());
```

### Réimporter tes données existantes

1. Dans l'ancienne version de Finance, clique sur **Exporter (JSON)** pour sauvegarder tes transactions/stock actuels (stockés dans le navigateur).
2. Une fois les tables ci-dessus créées et le nouveau code en ligne, va dans Finance → **Importer**, sélectionne ce même fichier JSON.
3. Tout est renvoyé vers Supabase avec les mêmes identifiants — les données seront alors visibles et synchronisées sur tous tes appareils.

---

## 9. Montages vidéo (table `builds` + bucket `build-videos`)

À exécuter une seule fois dans **Supabase → SQL Editor → New query** :

```sql
-- Table des montages
create table if not exists public.builds (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  video_url   text not null,
  video_path  text,
  sort_order  integer default 0,
  created_at  timestamptz default now()
);

alter table public.builds enable row level security;

create policy "Public read builds"
  on public.builds for select using (true);
create policy "Admin insert builds"
  on public.builds for insert with check (public.is_admin());
create policy "Admin update builds"
  on public.builds for update using (public.is_admin());
create policy "Admin delete builds"
  on public.builds for delete using (public.is_admin());

-- Espace de stockage des vidéos (public en lecture, 50 Mo max par vidéo)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('build-videos', 'build-videos', true, 52428800,
        array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update
  set public = true,
      file_size_limit = 52428800,
      allowed_mime_types = array['video/mp4', 'video/webm', 'video/quicktime'];

create policy "Public read build videos"
  on storage.objects for select
  using (bucket_id = 'build-videos');
create policy "Admin upload build videos"
  on storage.objects for insert
  with check (bucket_id = 'build-videos' and public.is_admin());
create policy "Admin delete build videos"
  on storage.objects for delete
  using (bucket_id = 'build-videos' and public.is_admin());
```
