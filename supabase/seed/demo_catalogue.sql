-- OPTA demo catalogue seed.
-- Requires 20261229130000_marketplace_demo_catalogue.sql to be applied first.
-- All rows are explicitly marked is_demo = true and must be reviewed/removed before launch.
-- This file only writes demo categories, products and images; it never touches real orders.
begin;

-- Categories
insert into public.categories (id, name, slug, description, sort_order, is_active) values
  ('339a7849-331f-54dc-b23d-93c29b04870b', 'Smartphones', 'smartphones', 'Téléphones mobiles et modèles récents pour rester connecté.', 1, true),
  ('78a84546-b958-5889-8c4b-8d1039023944', 'Électronique', 'electronique', 'Audio, image, objets connectés et équipements pour la maison.', 2, true),
  ('efbde1f8-47e6-50f8-bf70-947dd2e1beb3', 'Informatique', 'informatique', 'Ordinateurs, périphériques et équipements pour travailler et étudier.', 3, true),
  ('570728fc-18f6-587f-a6e2-750f3ad46d18', 'Accessoires', 'accessoires', 'Sacs, lunettes, montres et petits accessoires du quotidien.', 4, true),
  ('cd76a94a-9855-574c-ac70-50dd16c6f32a', 'Mode', 'mode', 'Vêtements et chaussures pour composer une garde-robe simple et actuelle.', 5, true),
  ('d493d6c0-b836-5cf0-90c8-fbd7a59e7b70', 'Maison', 'maison', 'Décoration, luminaires et linge de maison pour un intérieur soigné.', 6, true),
  ('29b14cd5-1f79-5080-8d37-8d196020e3e2', 'Électroménager', 'electromenager', 'Petits appareils et équipements pour la cuisine et l''entretien.', 7, true),
  ('04f8800a-82b8-590d-af35-986266c56009', 'Beauté', 'beaute', 'Soins, maquillage et parfums pour la routine beauté.', 8, true),
  ('a2c33744-bdcc-595e-b7a7-34f406aa086c', 'Sports et loisirs', 'sports-loisirs', 'Équipements pour bouger, s''entraîner et profiter du plein air.', 9, true)
on conflict (slug) do update set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order, is_active = true;

-- Products join categories by slug so the seed is safe when a category already exists.
insert into public.products (
  id, category_id, name, slug, short_description, description, product_type, origin,
  price_mga, currency, compare_at_price_mga, discount_percent, stock_quantity, status,
  cover_image_url, published_at, is_demo, is_featured, seller_profile_id
)
select
  v.id, c.id, v.name, v.slug, v.short_description, v.description, v.product_type, v.origin,
  round((v.base_price_mga::numeric * (100 - v.discount_percent)) / 100.0)::bigint,
  'MGA',
  case when v.discount_percent > 0 then v.base_price_mga else null end,
  v.discount_percent, v.stock_quantity, 'published',
  v.cover_image_url,
  now() - (v.published_offset_hours || ' hours')::interval,
  true, v.is_featured, null
from (values
  ('e2f94894-ebda-59d6-a539-00afd646a448'::uuid, 'smartphones', 'Nova X5 128 Go', 'nova-x5-128-go', 'Smartphone 6,5 pouces, 128 Go de stockage et batterie pour toute la journée.', 'Smartphone 6,5 pouces, 128 Go de stockage et batterie pour toute la journée.

Un smartphone conçu pour le quotidien : consultation, échanges et loisirs. La fiche rassemble les informations utiles avant l''achat.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 2490000::bigint, 10, 24, false, 'https://opta.carabin.workers.dev/demo/nova-x5-128-go.jpg', 1),
  ('6e07a3ea-0d38-5528-b988-45b478c6dd12'::uuid, 'informatique', 'Kibo Ordinateur portable 14 pouces', 'kibo-ordinateur-portable-14', 'Ordinateur portable 14 pouces pour le travail, les études et les projets du quotidien.', 'Ordinateur portable 14 pouces pour le travail, les études et les projets du quotidien.

Un matériel pensé pour le travail, les études et les projets personnels. Les informations essentielles sont détaillées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 2890000::bigint, 5, 9, true, 'https://opta.carabin.workers.dev/demo/kibo-ordinateur-portable-14.jpg', 2),
  ('f576fa77-ef79-5131-8330-b8f76d801352'::uuid, 'mode', 'Baskets urbaines blanches', 'baskets-urbaines-blanches', 'Baskets blanches à lacets, ligne classique et semelle souple.', 'Baskets blanches à lacets, ligne classique et semelle souple.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 249000::bigint, 0, 20, true, 'https://opta.carabin.workers.dev/demo/baskets-urbaines-blanches.jpg', 3),
  ('845a9478-ff28-5af9-9691-cc96e2d2fbc8'::uuid, 'electronique', 'AuraSound Casque nomade', 'aura-casque-nomade', 'Casque supra-auriculaire pour écouter musique et podcasts en déplacement.', 'Casque supra-auriculaire pour écouter musique et podcasts en déplacement.

Un équipement simple à installer, adapté à la maison et aux usages quotidiens. Les caractéristiques principales sont présentées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 189000::bigint, 0, 22, true, 'https://opta.carabin.workers.dev/demo/aura-casque-nomade.jpg', 4),
  ('78dcd7a4-cab0-54fc-9f61-616f28a7a3c3'::uuid, 'maison', 'Lampe de table en métal', 'lampe-table-metal', 'Lampe de table en métal, abat-jour orientable et lumière chaude.', 'Lampe de table en métal, abat-jour orientable et lumière chaude.

Un objet décoratif et utile pour créer une ambiance soignée à la maison. Les dimensions et les conseils d''entretien sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 149000::bigint, 0, 14, true, 'https://opta.carabin.workers.dev/demo/lampe-table-metal.jpg', 5),
  ('1bf6d493-f9d0-5059-9381-c7646983559f'::uuid, 'beaute', 'Palette de maquillage', 'palette-maquillage', 'Palette de maquillage et pinceaux assortis pour les yeux et le teint.', 'Palette de maquillage et pinceaux assortis pour les yeux et le teint.

Un produit à intégrer dans une routine simple, pour prendre soin de soi au quotidien. Les détails d''utilisation et les précautions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 149000::bigint, 10, 12, true, 'https://opta.carabin.workers.dev/demo/palette-maquillage.jpg', 6),
  ('752836fb-7579-518c-998a-a441c996db13'::uuid, 'accessoires', 'Sac week-end en cuir', 'sac-week-end-cuir', 'Sac week-end en cuir, format cabine et finitions soignées.', 'Sac week-end en cuir, format cabine et finitions soignées.

Un accessoire pratique qui complète votre équipement et accompagne vos déplacements. Les détails de fabrication et les dimensions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 189000::bigint, 0, 9, false, 'https://opta.carabin.workers.dev/demo/sac-week-end-cuir.jpg', 7),
  ('8cf5fbc9-9fec-53fd-912f-396f404b5bff'::uuid, 'electromenager', 'Machine à espresso', 'machine-espresso', 'Machine à espresso au format professionnel, pour un café serré et intense.', 'Machine à espresso au format professionnel, pour un café serré et intense.

Un appareil pensé pour faciliter le quotidien, avec des fonctions simples. Les caractéristiques et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 1190000::bigint, 10, 6, false, 'https://opta.carabin.workers.dev/demo/machine-espresso.jpg', 8),
  ('b9a01c93-d7aa-5fb5-85e7-37db46ab81b2'::uuid, 'sports-loisirs', 'Vélo de route performance', 'velo-route-performance', 'Vélo de route léger, cadre rigide et transmission performante pour les sorties sportives.', 'Vélo de route léger, cadre rigide et transmission performante pour les sorties sportives.

Un équipement pour bouger, s''entraîner ou profiter du plein air. Les dimensions, le poids et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 1890000::bigint, 10, 5, false, 'https://opta.carabin.workers.dev/demo/velo-route-performance.jpg', 9),
  ('845dc241-c247-5a78-80e4-e4965aad1947'::uuid, 'smartphones', 'Nova X5 Pro 256 Go', 'nova-x5-pro-256-go', 'La version Pro : 256 Go, grand écran et finitions soignées.', 'La version Pro : 256 Go, grand écran et finitions soignées.

Un smartphone conçu pour le quotidien : consultation, échanges et loisirs. La fiche rassemble les informations utiles avant l''achat.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 2990000::bigint, 0, 10, false, 'https://opta.carabin.workers.dev/demo/nova-x5-pro-256-go.jpg', 10),
  ('b591a358-ed2b-5e6c-bdca-e3f06695caa1'::uuid, 'smartphones', 'Orbit Mini 64 Go', 'orbit-mini-64-go', 'Format compact, écran lisible et 64 Go pour les usages essentiels.', 'Format compact, écran lisible et 64 Go pour les usages essentiels.

Un smartphone conçu pour le quotidien : consultation, échanges et loisirs. La fiche rassemble les informations utiles avant l''achat.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 1290000::bigint, 0, 18, false, 'https://opta.carabin.workers.dev/demo/orbit-mini-64-go.jpg', 11),
  ('24fd195e-2060-5878-bf4f-72bbd2bcff34'::uuid, 'smartphones', 'Pulse Note 5G', 'pulse-note-5g', 'Grand écran, connectivité 5G et autonomie confortable pour le quotidien.', 'Grand écran, connectivité 5G et autonomie confortable pour le quotidien.

Un smartphone conçu pour le quotidien : consultation, échanges et loisirs. La fiche rassemble les informations utiles avant l''achat.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 1790000::bigint, 5, 12, false, 'https://opta.carabin.workers.dev/demo/pulse-note-5g.jpg', 12),
  ('a3feaf5d-f39c-5a47-b61d-1128aa8a61d1'::uuid, 'smartphones', 'Luma S 128 Go', 'luma-s-128-go', 'Un smartphone sobre et fluide, avec 128 Go et un appareil photo polyvalent.', 'Un smartphone sobre et fluide, avec 128 Go et un appareil photo polyvalent.

Un smartphone conçu pour le quotidien : consultation, échanges et loisirs. La fiche rassemble les informations utiles avant l''achat.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 1590000::bigint, 15, 30, false, 'https://opta.carabin.workers.dev/demo/luma-s-128-go.jpg', 13),
  ('12854c12-e981-57ae-81d4-927693920b7a'::uuid, 'electronique', 'AuraSound Enceinte Bluetooth', 'aura-enceinte-bluetooth', 'Enceinte compacte à connexion Bluetooth pour la maison et les déplacements.', 'Enceinte compacte à connexion Bluetooth pour la maison et les déplacements.

Un équipement simple à installer, adapté à la maison et aux usages quotidiens. Les caractéristiques principales sont présentées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 249000::bigint, 12, 16, false, 'https://opta.carabin.workers.dev/demo/aura-enceinte-bluetooth.jpg', 14),
  ('f9aa42dc-f880-57ca-8b21-280b1fa4d05d'::uuid, 'electronique', 'ClairCam Appareil photo compact', 'claircam-appareil-photo', 'Appareil photo compact avec objectif polyvalent pour les débutants.', 'Appareil photo compact avec objectif polyvalent pour les débutants.

Un équipement simple à installer, adapté à la maison et aux usages quotidiens. Les caractéristiques principales sont présentées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 499000::bigint, 8, 0, false, 'https://opta.carabin.workers.dev/demo/claircam-appareil-photo.jpg', 15),
  ('8acfebf8-fd78-5455-9e2b-3853703f342e'::uuid, 'electronique', 'Krono Montre connectée', 'krono-montre-connectee', 'Montre connectée avec écran tactile, notifications et suivi d''activité.', 'Montre connectée avec écran tactile, notifications et suivi d''activité.

Un équipement simple à installer, adapté à la maison et aux usages quotidiens. Les caractéristiques principales sont présentées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 199000::bigint, 20, 25, false, 'https://opta.carabin.workers.dev/demo/krono-montre-connectee.jpg', 16),
  ('6a0b975a-c8eb-5934-ac8e-d0f432308922'::uuid, 'electronique', 'Vista Téléviseur LED 43 pouces', 'vista-televiseur-led-43', 'Téléviseur LED 43 pouces, idéal pour la maison et les contenus en streaming.', 'Téléviseur LED 43 pouces, idéal pour la maison et les contenus en streaming.

Un équipement simple à installer, adapté à la maison et aux usages quotidiens. Les caractéristiques principales sont présentées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 1390000::bigint, 10, 8, false, 'https://opta.carabin.workers.dev/demo/vista-televiseur-led-43.jpg', 17),
  ('2e79e2c3-9934-5bcb-ba3b-cfcd05f782b1'::uuid, 'informatique', 'Kibo Ordinateur portable 15 pouces', 'kibo-ordinateur-portable-15', 'Écran 15 pouces, clavier confortable et format adapté au bureau.', 'Écran 15 pouces, clavier confortable et format adapté au bureau.

Un matériel pensé pour le travail, les études et les projets personnels. Les informations essentielles sont détaillées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 3190000::bigint, 0, 7, false, 'https://opta.carabin.workers.dev/demo/kibo-ordinateur-portable-15.jpg', 18),
  ('115f97f0-0ae6-5d69-b7ad-1e96458945fa'::uuid, 'informatique', 'Kibo Ultrabook 13 pouces', 'kibo-ultrabook-13', 'Ultrabook léger 13 pouces, pensé pour les déplacements professionnels.', 'Ultrabook léger 13 pouces, pensé pour les déplacements professionnels.

Un matériel pensé pour le travail, les études et les projets personnels. Les informations essentielles sont détaillées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 2690000::bigint, 10, 11, false, 'https://opta.carabin.workers.dev/demo/kibo-ultrabook-13.jpg', 19),
  ('513798da-c210-5892-8308-9076f828819e'::uuid, 'informatique', 'Kibo Ordinateur studio', 'kibo-ordinateur-studio', 'Configuration orientée création et multitâche pour les projets exigeants.', 'Configuration orientée création et multitâche pour les projets exigeants.

Un matériel pensé pour le travail, les études et les projets personnels. Les informations essentielles sont détaillées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 3490000::bigint, 0, 5, false, 'https://opta.carabin.workers.dev/demo/kibo-ordinateur-studio.jpg', 20),
  ('9596cfb2-d69a-5c5c-93ca-e72e3d7086a9'::uuid, 'informatique', 'Clavier rétroéclairé compact', 'clavier-retroeclaire-compact', 'Clavier compact avec rétroéclairage pour travailler le soir.', 'Clavier compact avec rétroéclairage pour travailler le soir.

Un matériel pensé pour le travail, les études et les projets personnels. Les informations essentielles sont détaillées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 159000::bigint, 0, 34, false, 'https://opta.carabin.workers.dev/demo/clavier-retroeclaire-compact.jpg', 21),
  ('6fe42614-5d61-5591-aff4-65984f55c783'::uuid, 'informatique', 'Vista Écran 24 pouces', 'vista-ecran-24', 'Écran 24 pouces pour le télétravail, la programmation et les loisirs.', 'Écran 24 pouces pour le télétravail, la programmation et les loisirs.

Un matériel pensé pour le travail, les études et les projets personnels. Les informations essentielles sont détaillées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 690000::bigint, 15, 14, false, 'https://opta.carabin.workers.dev/demo/vista-ecran-24.jpg', 22),
  ('949c04d2-b335-5497-9843-3189e0be648f'::uuid, 'informatique', 'Kibo Tablette 10 pouces', 'kibo-tablette-10', 'Tablette 10 pouces avec accessoire de support pour lire, dessiner et naviguer.', 'Tablette 10 pouces avec accessoire de support pour lire, dessiner et naviguer.

Un matériel pensé pour le travail, les études et les projets personnels. Les informations essentielles sont détaillées dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 990000::bigint, 0, 13, false, 'https://opta.carabin.workers.dev/demo/kibo-tablette-10.jpg', 23),
  ('98c0501f-ac29-5d2d-9fc1-5e9f1ec60585'::uuid, 'accessoires', 'Sac à dos urbain 20 L', 'sac-a-dos-urbain-20l', 'Sac à dos 20 L avec compartiment principal et poches pratiques.', 'Sac à dos 20 L avec compartiment principal et poches pratiques.

Un accessoire pratique qui complète votre équipement et accompagne vos déplacements. Les détails de fabrication et les dimensions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 129000::bigint, 0, 40, false, 'https://opta.carabin.workers.dev/demo/sac-a-dos-urbain-20l.jpg', 24),
  ('b2b3af11-6830-58fc-a50b-aaf8933bf8b4'::uuid, 'accessoires', 'Sac à dos nomade 25 L', 'sac-a-dos-nomade-25l', 'Sac à dos 25 L pour les déplacements et les week-ends.', 'Sac à dos 25 L pour les déplacements et les week-ends.

Un accessoire pratique qui complète votre équipement et accompagne vos déplacements. Les détails de fabrication et les dimensions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 169000::bigint, 10, 18, false, 'https://opta.carabin.workers.dev/demo/sac-a-dos-nomade-25l.jpg', 25),
  ('9fa5bf38-161e-5af9-bd7c-975963f6a95d'::uuid, 'accessoires', 'Lunettes de soleil polarisées', 'lunettes-soleil-polarisees', 'Lunettes de soleil à verres polarisés pour une lecture confortable.', 'Lunettes de soleil à verres polarisés pour une lecture confortable.

Un accessoire pratique qui complète votre équipement et accompagne vos déplacements. Les détails de fabrication et les dimensions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 79000::bigint, 5, 26, false, 'https://opta.carabin.workers.dev/demo/lunettes-soleil-polarisees.jpg', 26),
  ('5bd14924-5a08-5979-ab21-cd9fd92a78a4'::uuid, 'accessoires', 'Montre à gousset classique', 'montre-a-gousset', 'Montre à gousset à chaîne, style vintage et finitions dorées.', 'Montre à gousset à chaîne, style vintage et finitions dorées.

Un accessoire pratique qui complète votre équipement et accompagne vos déplacements. Les détails de fabrication et les dimensions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 249000::bigint, 0, 12, false, 'https://opta.carabin.workers.dev/demo/montre-a-gousset.jpg', 27),
  ('cbce34f0-b00b-51cf-8922-b56830b1c8cd'::uuid, 'accessoires', 'Sac bandoulière compact', 'sac-bandouliere-compact', 'Sac bandoulière compact pour les essentiels, avec bandoulière réglable.', 'Sac bandoulière compact pour les essentiels, avec bandoulière réglable.

Un accessoire pratique qui complète votre équipement et accompagne vos déplacements. Les détails de fabrication et les dimensions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 149000::bigint, 15, 15, false, 'https://opta.carabin.workers.dev/demo/sac-bandouliere-compact.jpg', 28),
  ('bc3ac948-d449-5173-917b-c11ee5f59798'::uuid, 'accessoires', 'Parapluie transparent', 'parapluie-transparent', 'Parapluie transparent à armature légère pour les jours de pluie.', 'Parapluie transparent à armature légère pour les jours de pluie.

Un accessoire pratique qui complète votre équipement et accompagne vos déplacements. Les détails de fabrication et les dimensions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 49000::bigint, 0, 50, false, 'https://opta.carabin.workers.dev/demo/parapluie-transparent.jpg', 29),
  ('c001bbb1-c742-581e-9001-2ed169e07390'::uuid, 'accessoires', 'Chapeau de paille', 'chapeau-de-paille', 'Chapeau de paille à large bord pour se protéger du soleil.', 'Chapeau de paille à large bord pour se protéger du soleil.

Un accessoire pratique qui complète votre équipement et accompagne vos déplacements. Les détails de fabrication et les dimensions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 59000::bigint, 0, 0, false, 'https://opta.carabin.workers.dev/demo/chapeau-de-paille.jpg', 30),
  ('2e3e0c9f-b528-56f1-af2e-1c6a08845a04'::uuid, 'mode', 'Baskets noires en toile', 'baskets-noires-toile', 'Baskets noires en toile, légères et faciles à porter au quotidien.', 'Baskets noires en toile, légères et faciles à porter au quotidien.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 199000::bigint, 10, 16, false, 'https://opta.carabin.workers.dev/demo/baskets-noires-toile.jpg', 31),
  ('4bed5300-ea4e-512b-b8bc-82069a17b8e2'::uuid, 'mode', 'Robe midi jaune', 'robe-midi-jaune', 'Robe midi jaune à manches courtes, coupe fluide et estivale.', 'Robe midi jaune à manches courtes, coupe fluide et estivale.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 189000::bigint, 0, 7, false, 'https://opta.carabin.workers.dev/demo/robe-midi-jaune.jpg', 32),
  ('16e89f72-87a8-5847-9387-c7d12d663ad7'::uuid, 'mode', 'Robe noire élégante', 'robe-noire-elegante', 'Robe noire longue, coupe sobre pour les occasions spéciales.', 'Robe noire longue, coupe sobre pour les occasions spéciales.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 229000::bigint, 15, 9, false, 'https://opta.carabin.workers.dev/demo/robe-noire-elegante.jpg', 33),
  ('84d21c75-90d5-580c-b100-1852a3aaf3bb'::uuid, 'mode', 'Lot de t-shirts essentiels', 'lot-t-shirts-essentiels', 'Lot de t-shirts en coton, coloris neutres et coupe droite.', 'Lot de t-shirts en coton, coloris neutres et coupe droite.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 89000::bigint, 0, 35, false, 'https://opta.carabin.workers.dev/demo/lot-t-shirts-essentiels.jpg', 34),
  ('333c5608-2269-5443-b20a-35596e2e8c5f'::uuid, 'mode', 'Jean slim bleu', 'jean-slim-bleu', 'Jean slim bleu, coupe ajustée et denim confortable.', 'Jean slim bleu, coupe ajustée et denim confortable.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 159000::bigint, 5, 18, false, 'https://opta.carabin.workers.dev/demo/jean-slim-bleu.jpg', 35),
  ('ce577b55-bc66-591d-96c9-7a5ccb334a09'::uuid, 'mode', 'Veste blanche cintrée', 'veste-blanche-cintree', 'Veste blanche cintrée, coupe habillée pour les soirées et cérémonies.', 'Veste blanche cintrée, coupe habillée pour les soirées et cérémonies.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 269000::bigint, 0, 6, false, 'https://opta.carabin.workers.dev/demo/veste-blanche-cintree.jpg', 36),
  ('4268b6cc-9ea5-51a8-a4c8-e71e2372d53d'::uuid, 'mode', 'Bottines en cuir', 'bottines-en-cuir', 'Bottines en cuir à tige montante, semelle épaisse et finitions mates.', 'Bottines en cuir à tige montante, semelle épaisse et finitions mates.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 279000::bigint, 0, 10, false, 'https://opta.carabin.workers.dev/demo/bottines-en-cuir.jpg', 37),
  ('5835ab38-9c24-5257-ace8-0b1fabcea0fa'::uuid, 'mode', 'Écharpe en laine', 'echarpe-en-laine', 'Écharpe en laine douce et chaude, à porter sur les épaules ou autour du cou.', 'Écharpe en laine douce et chaude, à porter sur les épaules ou autour du cou.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 99000::bigint, 0, 22, false, 'https://opta.carabin.workers.dev/demo/echarpe-en-laine.jpg', 38),
  ('4eb9fbd9-1472-560e-9f71-800cb4b6eeeb'::uuid, 'mode', 'Coffret d''accessoires en cuir', 'coffret-accessoires-cuir', 'Un ensemble d''accessoires coordonnés : sac, ceinture, lunettes et portefeuille.', 'Un ensemble d''accessoires coordonnés : sac, ceinture, lunettes et portefeuille.

Une pièce à intégrer facilement dans une garde-robe quotidienne. La coupe et les conseils d''entretien sont décrits dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 149000::bigint, 10, 12, false, 'https://opta.carabin.workers.dev/demo/coffret-accessoires-cuir.jpg', 39),
  ('5012ef83-1579-5655-9418-60a7942b6f04'::uuid, 'maison', 'Lampadaire orientable', 'lampadaire-orientable', 'Lampadaire à bras orientable pour éclairer un coin lecture.', 'Lampadaire à bras orientable pour éclairer un coin lecture.

Un objet décoratif et utile pour créer une ambiance soignée à la maison. Les dimensions et les conseils d''entretien sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 199000::bigint, 10, 8, false, 'https://opta.carabin.workers.dev/demo/lampadaire-orientable.jpg', 40),
  ('dcb4ba3d-99bb-5048-8897-6a34d072c182'::uuid, 'maison', 'Vase en céramique', 'vase-ceramique', 'Vase en céramique à col arrondi pour fleurs fraîches ou séchées.', 'Vase en céramique à col arrondi pour fleurs fraîches ou séchées.

Un objet décoratif et utile pour créer une ambiance soignée à la maison. Les dimensions et les conseils d''entretien sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 89000::bigint, 0, 20, false, 'https://opta.carabin.workers.dev/demo/vase-ceramique.jpg', 41),
  ('195bbd01-9bd7-5cfd-9068-7bc92fb45182'::uuid, 'maison', 'Coussin décoratif', 'coussin-decoratif', 'Coussin décoratif au tissu texturé, pour habiller un canapé ou un lit.', 'Coussin décoratif au tissu texturé, pour habiller un canapé ou un lit.

Un objet décoratif et utile pour créer une ambiance soignée à la maison. Les dimensions et les conseils d''entretien sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 69000::bigint, 0, 25, false, 'https://opta.carabin.workers.dev/demo/coussin-decoratif.jpg', 42),
  ('ed9f2fcd-678e-5f40-a3f2-669ad3f2cee4'::uuid, 'maison', 'Parure de lit coton', 'parure-de-lit-coton', 'Parure de lit en coton, housse et taies assorties pour un lit confortable.', 'Parure de lit en coton, housse et taies assorties pour un lit confortable.

Un objet décoratif et utile pour créer une ambiance soignée à la maison. Les dimensions et les conseils d''entretien sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 249000::bigint, 15, 10, false, 'https://opta.carabin.workers.dev/demo/parure-de-lit-coton.jpg', 43),
  ('ee18e37e-e2c7-55e9-982d-1d27ab1a5ec0'::uuid, 'maison', 'Rideaux occultants', 'rideaux-occultants', 'Rideaux occultants pour limiter la lumière et préserver l''intimité.', 'Rideaux occultants pour limiter la lumière et préserver l''intimité.

Un objet décoratif et utile pour créer une ambiance soignée à la maison. Les dimensions et les conseils d''entretien sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 179000::bigint, 0, 0, false, 'https://opta.carabin.workers.dev/demo/rideaux-occultants.jpg', 44),
  ('1f6172ca-34ec-5032-8f15-77ddf7e8ef58'::uuid, 'maison', 'Réveil minimaliste', 'reveil-minimaliste', 'Réveil minimaliste à cadran rond, discret sur une table de chevet.', 'Réveil minimaliste à cadran rond, discret sur une table de chevet.

Un objet décoratif et utile pour créer une ambiance soignée à la maison. Les dimensions et les conseils d''entretien sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 79000::bigint, 5, 30, false, 'https://opta.carabin.workers.dev/demo/reveil-minimaliste.jpg', 45),
  ('15a8cc39-a4b8-5312-80cd-b35c39b03f4a'::uuid, 'electromenager', 'Moulin à café manuel', 'moulin-cafe-manuel', 'Moulin à café manuel en bois et métal, pour moudre juste avant la préparation.', 'Moulin à café manuel en bois et métal, pour moudre juste avant la préparation.

Un appareil pensé pour faciliter le quotidien, avec des fonctions simples. Les caractéristiques et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 129000::bigint, 0, 18, false, 'https://opta.carabin.workers.dev/demo/moulin-cafe-manuel.jpg', 46),
  ('d7f23397-79f2-582f-8637-f931492d46fe'::uuid, 'electromenager', 'Cafetière italienne', 'cafetiere-italienne', 'Cafetière italienne en acier, format compact pour un café corsé.', 'Cafetière italienne en acier, format compact pour un café corsé.

Un appareil pensé pour faciliter le quotidien, avec des fonctions simples. Les caractéristiques et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 99000::bigint, 5, 22, false, 'https://opta.carabin.workers.dev/demo/cafetiere-italienne.jpg', 47),
  ('eff9b446-a9ac-5749-8c30-53711e46e163'::uuid, 'electromenager', 'Réfrigérateur vintage', 'refrigerateur-vintage', 'Réfrigérateur au style rétro, avec un volume adapté à un petit foyer.', 'Réfrigérateur au style rétro, avec un volume adapté à un petit foyer.

Un appareil pensé pour faciliter le quotidien, avec des fonctions simples. Les caractéristiques et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 1890000::bigint, 0, 4, false, 'https://opta.carabin.workers.dev/demo/refrigerateur-vintage.jpg', 48),
  ('a648fc8a-b14a-5f1f-90bf-2518302efa4d'::uuid, 'electromenager', 'Grille-pain vintage', 'grille-pain-vintage', 'Grille-pain au style rétro, pour les tartines du matin.', 'Grille-pain au style rétro, pour les tartines du matin.

Un appareil pensé pour faciliter le quotidien, avec des fonctions simples. Les caractéristiques et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 119000::bigint, 0, 15, false, 'https://opta.carabin.workers.dev/demo/grille-pain-vintage.jpg', 49),
  ('c0ec4a66-88a2-5b9c-bfbf-85812e2f2cb2'::uuid, 'electromenager', 'Aspirateur balai', 'aspirateur-balai', 'Aspirateur balai sans fil pour un nettoyage rapide des sols et des tapis.', 'Aspirateur balai sans fil pour un nettoyage rapide des sols et des tapis.

Un appareil pensé pour faciliter le quotidien, avec des fonctions simples. Les caractéristiques et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 899000::bigint, 15, 5, false, 'https://opta.carabin.workers.dev/demo/aspirateur-balai.jpg', 50),
  ('c3d9f600-f742-5b41-8eb3-2f99cbffb6d7'::uuid, 'beaute', 'Pinceaux de maquillage', 'pinceaux-maquillage', 'Ensemble de pinceaux à maquillage pour le teint, les yeux et les lèvres.', 'Ensemble de pinceaux à maquillage pour le teint, les yeux et les lèvres.

Un produit à intégrer dans une routine simple, pour prendre soin de soi au quotidien. Les détails d''utilisation et les précautions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 99000::bigint, 0, 24, false, 'https://opta.carabin.workers.dev/demo/pinceaux-maquillage.jpg', 51),
  ('58f2b5d6-5b13-53ee-a83c-bb3668dbbfcd'::uuid, 'beaute', 'Rouge à lèvres longue tenue', 'rouge-levres-longue-tenue', 'Rouge à lèvres à couleur intense, pour une tenue de journée.', 'Rouge à lèvres à couleur intense, pour une tenue de journée.

Un produit à intégrer dans une routine simple, pour prendre soin de soi au quotidien. Les détails d''utilisation et les précautions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 59000::bigint, 0, 30, false, 'https://opta.carabin.workers.dev/demo/rouge-levres-longue-tenue.jpg', 52),
  ('b44d8b7f-9397-516d-b5fd-c227b7fc3bad'::uuid, 'beaute', 'Savon artisanal', 'savon-artisanal', 'Savon artisanal au format pain, pour une toilette douce.', 'Savon artisanal au format pain, pour une toilette douce.

Un produit à intégrer dans une routine simple, pour prendre soin de soi au quotidien. Les détails d''utilisation et les précautions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 35000::bigint, 0, 40, false, 'https://opta.carabin.workers.dev/demo/savon-artisanal.jpg', 53),
  ('6b9292b0-9bea-5235-b932-63cdccf9fcd5'::uuid, 'beaute', 'Flacon de parfum', 'flacon-de-parfum', 'Flacon de parfum au design élégant, pour une présentation soignée.', 'Flacon de parfum au design élégant, pour une présentation soignée.

Un produit à intégrer dans une routine simple, pour prendre soin de soi au quotidien. Les détails d''utilisation et les précautions sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 189000::bigint, 0, 0, false, 'https://opta.carabin.workers.dev/demo/flacon-de-parfum.jpg', 54),
  ('4882dccb-879d-5bb3-a510-627f7e493fc5'::uuid, 'sports-loisirs', 'Haltères de musculation 8 kg', 'halteres-musculation-8kg', 'Paire d''haltères de 8 kg pour la musculation à la maison, avec prises antidérapantes.', 'Paire d''haltères de 8 kg pour la musculation à la maison, avec prises antidérapantes.

Un équipement pour bouger, s''entraîner ou profiter du plein air. Les dimensions, le poids et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 159000::bigint, 0, 18, false, 'https://opta.carabin.workers.dev/demo/halteres-musculation-8kg.jpg', 55),
  ('cb0d2d3b-19e3-5f07-87e5-44aeda65f8f1'::uuid, 'sports-loisirs', 'Tente de camping 2 places', 'tente-camping-2-places', 'Tente de camping 2 places, montage simple et rangement compact.', 'Tente de camping 2 places, montage simple et rangement compact.

Un équipement pour bouger, s''entraîner ou profiter du plein air. Les dimensions, le poids et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 329000::bigint, 0, 9, false, 'https://opta.carabin.workers.dev/demo/tente-camping-2-places.jpg', 56),
  ('5dcd4045-3cdd-50f9-b79e-f0195b524745'::uuid, 'sports-loisirs', 'Tapis de yoga antidérapant', 'tapis-yoga-antiderapant', 'Tapis de yoga antidérapant pour les séances à la maison ou en plein air.', 'Tapis de yoga antidérapant pour les séances à la maison ou en plein air.

Un équipement pour bouger, s''entraîner ou profiter du plein air. Les dimensions, le poids et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 89000::bigint, 5, 28, false, 'https://opta.carabin.workers.dev/demo/tapis-yoga-antiderapant.jpg', 57),
  ('395b0692-b1f0-58ae-9b12-a3be7f7edf61'::uuid, 'sports-loisirs', 'Vélo de ville confort', 'velo-ville-confort', 'Vélo de ville au cadre stable, pour les trajets quotidiens et les balades.', 'Vélo de ville au cadre stable, pour les trajets quotidiens et les balades.

Un équipement pour bouger, s''entraîner ou profiter du plein air. Les dimensions, le poids et les conseils d''utilisation sont indiqués dans cette fiche.

Produit de démonstration : les visuels et les informations de cette fiche sont fictifs et seront remplacés par des produits réels avant le lancement.', 'individual', 'to_confirm', 1490000::bigint, 0, 7, false, 'https://opta.carabin.workers.dev/demo/velo-ville-confort.jpg', 58)
) as v(id, category_slug, name, slug, short_description, description, product_type, origin, base_price_mga, discount_percent, stock_quantity, is_featured, cover_image_url, published_offset_hours)
join public.categories c on c.slug = v.category_slug
on conflict (slug) do nothing;

-- One image per demo product. Existing products are reused by slug; duplicate URLs are skipped.
insert into public.product_images (id, product_id, url, alt_text, sort_order, is_cover)
select v.image_id, p.id, v.url, v.alt_text, 0,
  not exists (
    select 1 from public.product_images existing
    where existing.product_id = p.id and existing.is_cover = true
  )
from (values
  ('7bd0bc22-0ecb-52bc-99c0-2b3668ef1b58'::uuid, 'nova-x5-128-go', 'https://opta.carabin.workers.dev/demo/nova-x5-128-go.jpg', 'Nova X5 128 Go'),
  ('ca668ecb-f089-5b1e-932b-14208744826d'::uuid, 'kibo-ordinateur-portable-14', 'https://opta.carabin.workers.dev/demo/kibo-ordinateur-portable-14.jpg', 'Kibo Ordinateur portable 14 pouces'),
  ('af167e87-e15f-580e-a898-0fbc2db2eb2f'::uuid, 'baskets-urbaines-blanches', 'https://opta.carabin.workers.dev/demo/baskets-urbaines-blanches.jpg', 'Baskets urbaines blanches'),
  ('98d983df-2fb7-5c2b-83ca-a0b60bba5096'::uuid, 'aura-casque-nomade', 'https://opta.carabin.workers.dev/demo/aura-casque-nomade.jpg', 'AuraSound Casque nomade'),
  ('05f38d10-d15d-5f62-9fce-e65d8b9e29f5'::uuid, 'lampe-table-metal', 'https://opta.carabin.workers.dev/demo/lampe-table-metal.jpg', 'Lampe de table en métal'),
  ('3bd1a670-ec75-5079-b6be-b4c6b8109dd8'::uuid, 'palette-maquillage', 'https://opta.carabin.workers.dev/demo/palette-maquillage.jpg', 'Palette de maquillage'),
  ('315db166-b902-5716-b973-c1a40c193bd4'::uuid, 'sac-week-end-cuir', 'https://opta.carabin.workers.dev/demo/sac-week-end-cuir.jpg', 'Sac week-end en cuir'),
  ('cdc82fcf-1085-5281-a1a0-516039560069'::uuid, 'machine-espresso', 'https://opta.carabin.workers.dev/demo/machine-espresso.jpg', 'Machine à espresso'),
  ('64a30750-27c3-551a-bcaa-385a1e80b8a0'::uuid, 'velo-route-performance', 'https://opta.carabin.workers.dev/demo/velo-route-performance.jpg', 'Vélo de route performance'),
  ('51af587a-d2ef-5e82-81e3-ea976d9fc32f'::uuid, 'nova-x5-pro-256-go', 'https://opta.carabin.workers.dev/demo/nova-x5-pro-256-go.jpg', 'Nova X5 Pro 256 Go'),
  ('6f20bfd2-fc77-5165-84a3-3fce0a2491c3'::uuid, 'orbit-mini-64-go', 'https://opta.carabin.workers.dev/demo/orbit-mini-64-go.jpg', 'Orbit Mini 64 Go'),
  ('621eba08-e601-51b5-b2fa-823677b9a583'::uuid, 'pulse-note-5g', 'https://opta.carabin.workers.dev/demo/pulse-note-5g.jpg', 'Pulse Note 5G'),
  ('dbb534d5-8dcc-5332-b71d-653c82d73f10'::uuid, 'luma-s-128-go', 'https://opta.carabin.workers.dev/demo/luma-s-128-go.jpg', 'Luma S 128 Go'),
  ('f31eee9e-0605-5559-b699-f0bd567bdc53'::uuid, 'aura-enceinte-bluetooth', 'https://opta.carabin.workers.dev/demo/aura-enceinte-bluetooth.jpg', 'AuraSound Enceinte Bluetooth'),
  ('4f8ffd38-d4a8-5aa0-a685-42ed903208c6'::uuid, 'claircam-appareil-photo', 'https://opta.carabin.workers.dev/demo/claircam-appareil-photo.jpg', 'ClairCam Appareil photo compact'),
  ('f2dd3279-f226-5fe3-947a-9175ac3b1361'::uuid, 'krono-montre-connectee', 'https://opta.carabin.workers.dev/demo/krono-montre-connectee.jpg', 'Krono Montre connectée'),
  ('022be498-c7ca-5aaa-85cc-a6a810f36c83'::uuid, 'vista-televiseur-led-43', 'https://opta.carabin.workers.dev/demo/vista-televiseur-led-43.jpg', 'Vista Téléviseur LED 43 pouces'),
  ('31a3f998-73c9-589f-b70b-8f0111b1847b'::uuid, 'kibo-ordinateur-portable-15', 'https://opta.carabin.workers.dev/demo/kibo-ordinateur-portable-15.jpg', 'Kibo Ordinateur portable 15 pouces'),
  ('371bc7bb-32d1-5d13-b699-cbbe446b49bd'::uuid, 'kibo-ultrabook-13', 'https://opta.carabin.workers.dev/demo/kibo-ultrabook-13.jpg', 'Kibo Ultrabook 13 pouces'),
  ('fb730e8d-497d-5141-819f-e9daba7ec092'::uuid, 'kibo-ordinateur-studio', 'https://opta.carabin.workers.dev/demo/kibo-ordinateur-studio.jpg', 'Kibo Ordinateur studio'),
  ('1788e4c1-a65b-5105-acdc-1a9868d18dfe'::uuid, 'clavier-retroeclaire-compact', 'https://opta.carabin.workers.dev/demo/clavier-retroeclaire-compact.jpg', 'Clavier rétroéclairé compact'),
  ('bbca4712-bca8-5435-98fd-5b352fe185e6'::uuid, 'vista-ecran-24', 'https://opta.carabin.workers.dev/demo/vista-ecran-24.jpg', 'Vista Écran 24 pouces'),
  ('f3570740-37c6-5b7c-b242-2d31f7fa6dd1'::uuid, 'kibo-tablette-10', 'https://opta.carabin.workers.dev/demo/kibo-tablette-10.jpg', 'Kibo Tablette 10 pouces'),
  ('fcfd55ba-c378-5653-8ddd-6958d93d6bed'::uuid, 'sac-a-dos-urbain-20l', 'https://opta.carabin.workers.dev/demo/sac-a-dos-urbain-20l.jpg', 'Sac à dos urbain 20 L'),
  ('fd73ab23-5996-5b5f-b6c7-b813142193f5'::uuid, 'sac-a-dos-nomade-25l', 'https://opta.carabin.workers.dev/demo/sac-a-dos-nomade-25l.jpg', 'Sac à dos nomade 25 L'),
  ('01989548-63da-5a28-a178-93866d8dcff5'::uuid, 'lunettes-soleil-polarisees', 'https://opta.carabin.workers.dev/demo/lunettes-soleil-polarisees.jpg', 'Lunettes de soleil polarisées'),
  ('99faa7ca-fecc-51fe-910b-4b9acd0d78e0'::uuid, 'montre-a-gousset', 'https://opta.carabin.workers.dev/demo/montre-a-gousset.jpg', 'Montre à gousset classique'),
  ('0548dd9a-3cca-52f6-8503-b5133b4ea749'::uuid, 'sac-bandouliere-compact', 'https://opta.carabin.workers.dev/demo/sac-bandouliere-compact.jpg', 'Sac bandoulière compact'),
  ('0b7415f6-24f8-5711-bf7b-67d6b8e65ad7'::uuid, 'parapluie-transparent', 'https://opta.carabin.workers.dev/demo/parapluie-transparent.jpg', 'Parapluie transparent'),
  ('a4a23147-dd13-5fe7-acdf-f785707dc0fa'::uuid, 'chapeau-de-paille', 'https://opta.carabin.workers.dev/demo/chapeau-de-paille.jpg', 'Chapeau de paille'),
  ('16346c9f-26e5-52fa-82df-d0288af16125'::uuid, 'baskets-noires-toile', 'https://opta.carabin.workers.dev/demo/baskets-noires-toile.jpg', 'Baskets noires en toile'),
  ('6a9a2ddb-2d31-5edf-aa6d-fdf27921f433'::uuid, 'robe-midi-jaune', 'https://opta.carabin.workers.dev/demo/robe-midi-jaune.jpg', 'Robe midi jaune'),
  ('7b0885e0-565f-5ddc-bb53-833f3e2b4122'::uuid, 'robe-noire-elegante', 'https://opta.carabin.workers.dev/demo/robe-noire-elegante.jpg', 'Robe noire élégante'),
  ('83421785-7e38-5308-a4e1-1b18dd1c7abd'::uuid, 'lot-t-shirts-essentiels', 'https://opta.carabin.workers.dev/demo/lot-t-shirts-essentiels.jpg', 'Lot de t-shirts essentiels'),
  ('4be3cc1e-0821-589e-b330-03b80e0aa30f'::uuid, 'jean-slim-bleu', 'https://opta.carabin.workers.dev/demo/jean-slim-bleu.jpg', 'Jean slim bleu'),
  ('165369f3-c4fc-553d-b4ef-1259d7261c2d'::uuid, 'veste-blanche-cintree', 'https://opta.carabin.workers.dev/demo/veste-blanche-cintree.jpg', 'Veste blanche cintrée'),
  ('ce5cda15-c2bb-506b-966e-5d258ed4ee11'::uuid, 'bottines-en-cuir', 'https://opta.carabin.workers.dev/demo/bottines-en-cuir.jpg', 'Bottines en cuir'),
  ('a8e2f246-4b4e-5f15-b0e7-d147be5b992e'::uuid, 'echarpe-en-laine', 'https://opta.carabin.workers.dev/demo/echarpe-en-laine.jpg', 'Écharpe en laine'),
  ('699e8eda-596f-5e32-9d2f-0eabb0c8ce1e'::uuid, 'coffret-accessoires-cuir', 'https://opta.carabin.workers.dev/demo/coffret-accessoires-cuir.jpg', 'Coffret d''accessoires en cuir'),
  ('45372b92-2382-5a0b-bac8-89b169950dcb'::uuid, 'lampadaire-orientable', 'https://opta.carabin.workers.dev/demo/lampadaire-orientable.jpg', 'Lampadaire orientable'),
  ('f100cf77-b6fe-53df-b8cc-ef3dfefc488e'::uuid, 'vase-ceramique', 'https://opta.carabin.workers.dev/demo/vase-ceramique.jpg', 'Vase en céramique'),
  ('6ffdb808-635f-567b-bfef-06e9e74d695d'::uuid, 'coussin-decoratif', 'https://opta.carabin.workers.dev/demo/coussin-decoratif.jpg', 'Coussin décoratif'),
  ('c46125a0-8352-5ccf-911e-117087fcc1bf'::uuid, 'parure-de-lit-coton', 'https://opta.carabin.workers.dev/demo/parure-de-lit-coton.jpg', 'Parure de lit coton'),
  ('e7a0e99b-b722-5039-bd64-17ec34f6c2b1'::uuid, 'rideaux-occultants', 'https://opta.carabin.workers.dev/demo/rideaux-occultants.jpg', 'Rideaux occultants'),
  ('d35f42f4-7af8-58cd-af7d-1afde04c9bff'::uuid, 'reveil-minimaliste', 'https://opta.carabin.workers.dev/demo/reveil-minimaliste.jpg', 'Réveil minimaliste'),
  ('bb259c26-5c34-5dc2-9af7-c816c743119b'::uuid, 'moulin-cafe-manuel', 'https://opta.carabin.workers.dev/demo/moulin-cafe-manuel.jpg', 'Moulin à café manuel'),
  ('d1752887-a722-50eb-a0c3-79492ce5947a'::uuid, 'cafetiere-italienne', 'https://opta.carabin.workers.dev/demo/cafetiere-italienne.jpg', 'Cafetière italienne'),
  ('171e415f-018a-59b6-99ae-b66c1b467fe6'::uuid, 'refrigerateur-vintage', 'https://opta.carabin.workers.dev/demo/refrigerateur-vintage.jpg', 'Réfrigérateur vintage'),
  ('4a4ca699-d58e-5f85-b1d1-a32361cf37ae'::uuid, 'grille-pain-vintage', 'https://opta.carabin.workers.dev/demo/grille-pain-vintage.jpg', 'Grille-pain vintage'),
  ('482dcfd4-49dd-56e3-8acc-151442449ab6'::uuid, 'aspirateur-balai', 'https://opta.carabin.workers.dev/demo/aspirateur-balai.jpg', 'Aspirateur balai'),
  ('15404cf0-9368-53b3-ac10-cb2b63cfb8e5'::uuid, 'pinceaux-maquillage', 'https://opta.carabin.workers.dev/demo/pinceaux-maquillage.jpg', 'Pinceaux de maquillage'),
  ('928923d9-ef19-5f8b-b043-a1d2d427ad63'::uuid, 'rouge-levres-longue-tenue', 'https://opta.carabin.workers.dev/demo/rouge-levres-longue-tenue.jpg', 'Rouge à lèvres longue tenue'),
  ('5bf3d635-6df2-58b7-9685-cd42d478b406'::uuid, 'savon-artisanal', 'https://opta.carabin.workers.dev/demo/savon-artisanal.jpg', 'Savon artisanal'),
  ('d32741c1-018b-54b1-8edf-a3379cee09ea'::uuid, 'flacon-de-parfum', 'https://opta.carabin.workers.dev/demo/flacon-de-parfum.jpg', 'Flacon de parfum'),
  ('a9282cfe-4fbc-503d-848a-51bd55408982'::uuid, 'halteres-musculation-8kg', 'https://opta.carabin.workers.dev/demo/halteres-musculation-8kg.jpg', 'Haltères de musculation 8 kg'),
  ('ecab568c-9c2a-5a4f-ace6-3cab8ddb8889'::uuid, 'tente-camping-2-places', 'https://opta.carabin.workers.dev/demo/tente-camping-2-places.jpg', 'Tente de camping 2 places'),
  ('4b2d6968-db4e-563c-8211-89c6e335064a'::uuid, 'tapis-yoga-antiderapant', 'https://opta.carabin.workers.dev/demo/tapis-yoga-antiderapant.jpg', 'Tapis de yoga antidérapant'),
  ('18822a0a-fd86-57d8-9f17-7496c20ea38e'::uuid, 'velo-ville-confort', 'https://opta.carabin.workers.dev/demo/velo-ville-confort.jpg', 'Vélo de ville confort')
) as v(image_id, product_slug, url, alt_text)
join public.products p on p.slug = v.product_slug
where not exists (
  select 1 from public.product_images existing
  where existing.product_id = p.id and existing.url = v.url
);

commit;
