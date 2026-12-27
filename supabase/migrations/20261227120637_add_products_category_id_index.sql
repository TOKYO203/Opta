-- Index the products.category_id foreign key to avoid sequential scans
-- when categories are joined, updated, or deleted.
create index if not exists products_category_id_idx
  on public.products(category_id);
