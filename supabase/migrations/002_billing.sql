-- Dojoburo · plans and subscriptions. Run it once, after 001_init.sql.
--
-- Stripe is the source of truth. Nobody signed in can write here: the plan of a
-- workspace changes only through apply_subscription, reserved for the server.

alter table public.workspaces drop constraint workspaces_plan_check;
update public.workspaces set plan = 'business' where plan = 'team';
alter table public.workspaces add constraint workspaces_plan_check check (plan in ('community', 'solo', 'business', 'enterprise'));

create or replace function private.plan_limits(p_plan text) returns table (agents integer, checks bigint, members integer, retention_days integer, per_minute integer)
language sql immutable set search_path = '' as $$
  select p.agents, p.checks, p.members, p.retention_days, p.per_minute from (values
    ('community', 1, 10000::bigint, 1, 7, 300),
    ('solo', 5, 200000::bigint, 2, 30, 600),
    ('business', 25, 2000000::bigint, 15, 90, 3000),
    ('enterprise', 250, 20000000::bigint, 100, 365, 10000)
  ) as p (plan, agents, checks, members, retention_days, per_minute)
  where p.plan = p_plan
$$;

create table public.billing (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  customer_id text not null unique check (customer_id ~ '^cus_\w+$'),
  subscription_id text unique,
  status text not null default 'none',
  plan text check (plan in ('solo', 'business', 'enterprise')),
  every text check (every in ('month', 'year')),
  renews_at timestamptz,
  ends_at timestamptz,
  seen_at timestamptz not null default '-infinity',
  created_at timestamptz not null default now()
);
alter table public.billing enable row level security;
revoke all on public.billing from public, anon, authenticated;
grant all on public.billing to service_role;
-- The Stripe identifiers stay on the server.
grant select (workspace_id, status, plan, every, renews_at, ends_at) on public.billing to authenticated;
create policy "admins read" on public.billing for select to authenticated using (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));

-- A late payment keeps its plan while Stripe tries again; a guard is not cut for a card that expired.
create function private.is_paid(p_status text) returns boolean
language sql immutable set search_path = '' as $$ select coalesce(p_status in ('active', 'trialing', 'past_due'), false) $$;

/* The first customer written wins: two clicks at once end on the same one. */
create function public.link_customer(p_workspace uuid, p_customer text) returns text
language sql security definer set search_path = '' as $$
  insert into public.billing as b (workspace_id, customer_id) values (p_workspace, p_customer)
  on conflict (workspace_id) do update set customer_id = b.customer_id returning b.customer_id
$$;

/* p_seen: when the state was read at Stripe. Events arrive in any order, an older reading never replaces a newer one. */
create function public.apply_subscription(p_customer text, p_subscription text, p_status text, p_plan text, p_every text, p_renews timestamptz, p_ends timestamptz, p_seen timestamptz) returns text
language plpgsql security definer set search_path = '' as $$
declare b public.billing;
begin
  select * into b from public.billing where customer_id = p_customer for update;
  if not found then return 'unknown_customer'; end if;
  if b.seen_at > p_seen then return 'older'; end if;
  -- The end of a former subscription does not close the current one.
  if b.subscription_id is distinct from p_subscription and private.is_paid(b.status) and not private.is_paid(p_status) then return 'other'; end if;
  update public.billing set subscription_id = p_subscription, status = p_status, plan = p_plan, every = p_every, renews_at = p_renews, ends_at = p_ends, seen_at = p_seen where workspace_id = b.workspace_id;
  update public.workspaces w set plan = case when private.is_paid(p_status) then p_plan else 'community' end
  where w.id = b.workspace_id and w.plan is distinct from case when private.is_paid(p_status) then p_plan else 'community' end;
  return 'applied';
end $$;

-- A workspace that disappears must not leave a subscription running behind it.
create or replace function public.delete_workspace(p_workspace uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_workspace not in (select private.my_workspaces(array['owner'])) then raise exception 'forbidden' using errcode = '42501'; end if;
  if exists (select 1 from public.billing b where b.workspace_id = p_workspace and private.is_paid(b.status)) then raise exception 'subscription_active' using errcode = 'check_violation'; end if;
  delete from public.workspaces where id = p_workspace;
end $$;

revoke all on function public.link_customer(uuid, text), public.apply_subscription(text, text, text, text, text, timestamptz, timestamptz, timestamptz), private.is_paid(text) from public, anon, authenticated;
grant execute on function public.link_customer(uuid, text), public.apply_subscription(text, text, text, text, text, timestamptz, timestamptz, timestamptz), private.is_paid(text) to service_role;
