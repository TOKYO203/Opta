-- Owner read access to orders and order lines. Checkout writes remain
-- exclusively through the authenticated SECURITY DEFINER order RPC.

grant select on table public.orders, public.order_items to authenticated;

create policy "Owners can read their orders"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Owners can read their order items"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1
      from public.orders o
      where o.id = order_items.order_id
        and o.user_id = (select auth.uid())
    )
  );
