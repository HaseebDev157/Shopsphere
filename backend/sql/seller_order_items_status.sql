alter table public.order_items
  add column if not exists status text not null default 'pending';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'order_items_status_check'
      and conrelid = 'public.order_items'::regclass
  ) then
    alter table public.order_items
      add constraint order_items_status_check
      check (status in ('pending', 'shipped', 'delivered'));
  end if;
end $$;

create or replace function public.update_seller_order_item_status(
  p_item_id text,
  p_seller_id text,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id text;
  v_seller_id text;
  v_current_status text;
  v_order_status text;
  v_result jsonb;
begin
  if p_status not in ('shipped', 'delivered') then
    raise exception 'Invalid order item status';
  end if;

  select oi.order_id::text, oi.seller_id::text, oi.status, o.status
  into v_order_id, v_seller_id, v_current_status, v_order_status
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where oi.id::text = p_item_id;

  if v_order_id is null then
    raise exception 'Order item not found';
  end if;
  if v_seller_id <> p_seller_id then
    raise exception 'You can only update your own order items';
  end if;
  if v_order_status = 'cancelled' then
    raise exception 'Cancelled orders cannot be updated';
  end if;
  if v_current_status = 'delivered' and p_status <> 'delivered' then
    raise exception 'A delivered item cannot be changed back';
  end if;

  update public.order_items
  set status = p_status
  where id::text = p_item_id;

  if not exists (
    select 1
    from public.order_items oi
    where oi.order_id::text = v_order_id
      and oi.status <> 'delivered'
  ) then
    update public.orders
    set status = 'delivered',
        payment_status = 'paid'
    where id::text = v_order_id;
  end if;

  select jsonb_build_object(
    'orderId', o.id,
    'orderStatus', o.status,
    'paymentStatus', o.payment_status
  )
  into v_result
  from public.orders o
  where o.id::text = v_order_id;

  return v_result;
end;
$$;

revoke all on function public.update_seller_order_item_status(text, text, text) from public;
grant execute on function public.update_seller_order_item_status(text, text, text) to service_role;
