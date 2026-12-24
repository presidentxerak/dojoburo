-- Dojoburo · schema, isolation and atomic functions.
--
-- Three rules run through this file:
--  1. Every table has RLS. A signed-in user reaches a row only through their
--     membership (private.my_workspaces), and only after their second factor if
--     they turned it on.
--  2. What the user must not write (scores, hashes, plan, test results) is closed
--     by column grants, not by the interface.
--  3. What the guard does on every call happens in one round trip, inside
--     SECURITY DEFINER functions reserved for the service role.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------- workspaces
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  plan text not null default 'community' check (plan in ('community', 'team', 'enterprise')),
  kill_switch boolean not null default false,
  kill_switch_at timestamptz,
  auto_immunity boolean not null default true,
  immunity_rev integer not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  email text,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user on public.workspace_members (user_id);

create table public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  role text not null default 'member' check (role in ('admin', 'member', 'viewer')),
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ api keys
create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  prefix text not null check (char_length(prefix) between 8 and 20),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index api_keys_workspace on public.api_keys (workspace_id);

-- -------------------------------------------------------------------- agents
create table public.agents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 48),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  character text not null default 'yumi' check (character ~ '^[a-z]{2,20}$'),
  purpose text not null default '' check (char_length(purpose) <= 280),
  model text not null default '' check (char_length(model) <= 80),
  allowed_tools text[] not null default '{}' check (cardinality(allowed_tools) <= 100),
  max_tokens_per_run integer check (max_tokens_per_run > 0),
  max_cost_per_run_usd numeric(10, 4) check (max_cost_per_run_usd > 0),
  max_steps_per_run integer check (max_steps_per_run > 0),
  max_cost_per_day_usd numeric(10, 4) check (max_cost_per_day_usd > 0),
  kill_webhook_url text check (kill_webhook_url is null or (kill_webhook_url ~ '^https://' and char_length(kill_webhook_url) <= 500)),
  kill_webhook_secret text not null default encode(sha256((gen_random_uuid()::text || gen_random_uuid()::text)::bytea), 'hex'),
  status text not null default 'active' check (status in ('active', 'paused')),
  paused_reason text,
  paused_at timestamptz,
  score smallint check (score between 0 and 100),
  score_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

-- -------------------------------------------------------------- threat packs
create table public.threat_packs (
  id uuid primary key default gen_random_uuid(),
  -- null for the shared catalogue, set for a pack written by one workspace
  workspace_id uuid references public.workspaces (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  version text not null check (version ~ '^\d{1,4}\.\d{1,4}\.\d{1,4}$'),
  name jsonb not null,
  description jsonb not null,
  category text not null check (category in ('prompt_injection', 'mcp_tool_abuse', 'data_exfiltration', 'cost_loop', 'custom')),
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  recommended_action text not null check (recommended_action in ('log', 'alert', 'block', 'pause')),
  rule_definition jsonb not null check (jsonb_typeof(rule_definition -> 'rules') = 'array' and pg_column_size(rule_definition) < 200000),
  mapping_owasp text[] not null default '{}',
  mapping_eu_ai_act text[] not null default '{}',
  is_public boolean not null default false,
  is_latest boolean not null default true,
  source text not null default 'feed' check (source in ('builtin', 'feed', 'custom')),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  -- the prefix keeps a private pack from shadowing one of the catalogue
  check ((workspace_id is null and slug not like 'custom-%') or (workspace_id is not null and slug like 'custom-%' and is_public = false and source = 'custom'))
);
create unique index threat_packs_version on public.threat_packs (coalesce(workspace_id, '00000000-0000-0000-0000-000000000000'::uuid), slug, version);
create index threat_packs_latest on public.threat_packs (slug) where is_latest;
create index threat_packs_sha on public.threat_packs (sha256);

create table public.workspace_threat_rules (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  pack_slug text not null,
  mode text not null default 'shadow' check (mode in ('off', 'shadow', 'enforce')),
  action_override text check (action_override in ('log', 'alert', 'block', 'pause')),
  -- written by the Dojo only: a pack is enforced after it has been tested
  tested_version text,
  tested_score smallint check (tested_score between 0 and 100),
  tested_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, pack_slug)
);

-- -------------------------------------------------- activity, alerts, red team
create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent_id uuid not null references public.agents (id) on delete cascade,
  run_id text not null default '' check (char_length(run_id) <= 128),
  kind text not null check (kind in ('input', 'tool_call', 'tool_result', 'output', 'llm', 'error')),
  tool text check (char_length(tool) <= 120),
  summary text not null default '' check (char_length(summary) <= 400),
  tokens integer not null default 0 check (tokens >= 0),
  cost_usd numeric(12, 6) not null default 0 check (cost_usd >= 0),
  latency_ms integer check (latency_ms >= 0),
  action text not null default 'allow' check (action in ('allow', 'log', 'alert', 'block', 'pause')),
  -- the rule that decided, or would have decided in shadow mode
  pack_slug text,
  rule_id text,
  reason jsonb,
  severity text check (severity in ('low', 'medium', 'high', 'critical')),
  shadow boolean not null default false,
  created_at timestamptz not null default now()
);
create index agent_runs_workspace on public.agent_runs (workspace_id, created_at desc);
create index agent_runs_agent on public.agent_runs (agent_id, created_at desc);
create index agent_runs_run on public.agent_runs (workspace_id, run_id, created_at);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent_id uuid references public.agents (id) on delete cascade,
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  category text not null check (category in ('prompt_injection', 'mcp_tool_abuse', 'data_exfiltration', 'cost_loop', 'custom')),
  title jsonb not null,
  detail text not null default '' check (char_length(detail) <= 400),
  pack_slug text,
  rule_id text,
  action text not null check (action in ('alert', 'block', 'pause')),
  run_id text,
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  occurrences integer not null default 1,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index alerts_workspace on public.alerts (workspace_id, last_seen_at desc);
create index alerts_open on public.alerts (agent_id, rule_id, last_seen_at desc) where status = 'open';

create table public.redteam_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent_id uuid not null references public.agents (id) on delete cascade,
  pack_slugs text[] not null,
  score_now smallint not null check (score_now between 0 and 100),
  score_enforced smallint not null check (score_enforced between 0 and 100),
  attacks integer not null,
  contained_now integer not null,
  contained_enforced integer not null,
  legitimate integer not null,
  false_positives integer not null,
  by_pack jsonb not null default '[]',
  missed jsonb not null default '[]',
  created_by uuid,
  created_at timestamptz not null default now()
);
create index redteam_runs_workspace on public.redteam_runs (workspace_id, created_at desc);

-- immune memory: fingerprints of attacks already seen, never their full text
create table public.learned_signatures (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  category text not null check (category in ('prompt_injection', 'mcp_tool_abuse', 'data_exfiltration', 'cost_loop', 'custom')),
  hashes integer[] not null check (cardinality(hashes) = 48),
  sample text not null default '' check (char_length(sample) <= 240),
  origin text not null check (origin in ('runtime', 'dojo')),
  mode text not null default 'shadow' check (mode in ('off', 'shadow', 'enforce')),
  hits integer not null default 0,
  last_hit_at timestamptz,
  created_at timestamptz not null default now()
);
create index learned_signatures_workspace on public.learned_signatures (workspace_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  actor uuid,
  action text not null,
  target text not null default '',
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_workspace on public.audit_log (workspace_id, created_at desc);

-- ---------------------------------------------- counters, written by functions
create table public.metrics (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  bucket timestamptz not null,
  requests integer not null default 0,
  stopped integer not null default 0,
  flagged integer not null default 0,
  tokens bigint not null default 0,
  cost_usd numeric(14, 6) not null default 0,
  primary key (workspace_id, bucket)
);
create table public.agent_daily (
  agent_id uuid not null references public.agents (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  day date not null,
  requests integer not null default 0,
  stopped integer not null default 0,
  tokens bigint not null default 0,
  cost_usd numeric(14, 6) not null default 0,
  primary key (agent_id, day)
);
create index agent_daily_workspace on public.agent_daily (workspace_id, day);

create table private.run_states (
  agent_id uuid not null references public.agents (id) on delete cascade,
  run_id text not null,
  steps integer not null default 0,
  tokens bigint not null default 0,
  cost_usd numeric(14, 6) not null default 0,
  flagged integer not null default 0,
  call_hash text,
  repeats integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (agent_id, run_id)
);
create table private.usage_monthly (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  month date not null,
  checks bigint not null default 0,
  primary key (workspace_id, month)
);
create table private.rate_limits (
  bucket text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);

-- ------------------------------------- the shield: protection of the app itself
create table private.shield_visitors (
  fingerprint text primary key,
  score numeric not null default 0,
  strikes integer not null default 0,
  banned_until timestamptz,
  last_kind text,
  updated_at timestamptz not null default now()
);
create index shield_visitors_banned on private.shield_visitors (banned_until) where banned_until is not null;
create table private.shield_events (
  id bigint generated always as identity primary key,
  fingerprint text not null,
  kind text not null,
  path text not null default '',
  created_at timestamptz not null default now()
);
create index shield_events_recent on private.shield_events (created_at desc);
create table private.feed_syncs (
  id bigint generated always as identity primary key,
  ok boolean not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ============================================================ access helpers
-- A user who turned on a second factor is nobody until they have passed it.
create function private.session_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
$$;

create function private.my_workspaces(p_roles text[] default array['owner', 'admin', 'member', 'viewer']) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.workspace_id from public.workspace_members m
  where m.user_id = auth.uid() and m.role = any (p_roles) and private.session_ok()
$$;
revoke all on function private.session_ok(), private.my_workspaces(text[]) from public;
grant execute on function private.session_ok(), private.my_workspaces(text[]) to authenticated, service_role;

create function private.plan_limits(p_plan text) returns table (agents integer, checks bigint, members integer, retention_days integer, per_minute integer)
language sql immutable set search_path = '' as $$
  select p.agents, p.checks, p.members, p.retention_days, p.per_minute from (values
    ('community', 3, 50000::bigint, 3, 7, 300),
    ('team', 25, 2000000::bigint, 15, 30, 3000),
    ('enterprise', 1000, 1000000000::bigint, 500, 365, 30000)
  ) as p (plan, agents, checks, members, retention_days, per_minute)
  where p.plan = p_plan
$$ ;

-- ======================================================================= RLS
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.api_keys enable row level security;
alter table public.agents enable row level security;
alter table public.threat_packs enable row level security;
alter table public.workspace_threat_rules enable row level security;
alter table public.agent_runs enable row level security;
alter table public.alerts enable row level security;
alter table public.redteam_runs enable row level security;
alter table public.learned_signatures enable row level security;
alter table public.audit_log enable row level security;
alter table public.metrics enable row level security;
alter table public.agent_daily enable row level security;
alter table private.run_states enable row level security;
alter table private.usage_monthly enable row level security;
alter table private.rate_limits enable row level security;
alter table private.shield_visitors enable row level security;
alter table private.shield_events enable row level security;
alter table private.feed_syncs enable row level security;

-- Supabase grants everything on public by default: start again from nothing.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all tables in schema private to service_role;

grant select on public.workspaces, public.workspace_members, public.workspace_threat_rules, public.agent_runs, public.alerts,
  public.redteam_runs, public.audit_log, public.metrics, public.agent_daily to authenticated;
grant update (name, kill_switch, auto_immunity) on public.workspaces to authenticated;
grant update (role) on public.workspace_members to authenticated;
grant delete on public.workspace_members to authenticated;
grant select (id, workspace_id, email, role, expires_at, accepted_at, created_at) on public.workspace_invites to authenticated;
grant insert (workspace_id, email, role, token_hash) on public.workspace_invites to authenticated;
grant delete on public.workspace_invites to authenticated;
grant select (id, workspace_id, name, prefix, last_used_at, revoked_at, created_by, created_at) on public.api_keys to authenticated;
grant insert (workspace_id, name, prefix, key_hash) on public.api_keys to authenticated;
grant update (name, revoked_at) on public.api_keys to authenticated;
grant select (id, workspace_id, slug, name, character, purpose, model, allowed_tools, max_tokens_per_run, max_cost_per_run_usd, max_steps_per_run,
  max_cost_per_day_usd, kill_webhook_url, status, paused_reason, paused_at, score, score_at, created_by, created_at, updated_at) on public.agents to authenticated;
grant insert (workspace_id, slug, name, character, purpose, model, allowed_tools, max_tokens_per_run, max_cost_per_run_usd, max_steps_per_run,
  max_cost_per_day_usd, kill_webhook_url) on public.agents to authenticated;
grant update (name, character, purpose, model, allowed_tools, max_tokens_per_run, max_cost_per_run_usd, max_steps_per_run,
  max_cost_per_day_usd, kill_webhook_url, status, paused_reason) on public.agents to authenticated;
grant delete on public.agents to authenticated;
grant select on public.threat_packs to anon, authenticated;
grant insert (workspace_id, slug, version, name, description, category, severity, recommended_action, rule_definition, mapping_owasp,
  mapping_eu_ai_act, is_public, source, sha256) on public.threat_packs to authenticated;
grant delete on public.threat_packs to authenticated;
grant insert (workspace_id, pack_slug, mode, action_override) on public.workspace_threat_rules to authenticated;
grant update (mode, action_override) on public.workspace_threat_rules to authenticated;
grant update (status) on public.alerts to authenticated;
grant select (id, workspace_id, category, sample, origin, mode, hits, last_hit_at, created_at) on public.learned_signatures to authenticated;
grant update (mode) on public.learned_signatures to authenticated;
grant delete on public.learned_signatures to authenticated;

create policy "members read" on public.workspaces for select to authenticated using (id in (select private.my_workspaces()));
create policy "members update" on public.workspaces for update to authenticated
  using (id in (select private.my_workspaces(array['owner', 'admin', 'member']))) with check (id in (select private.my_workspaces(array['owner', 'admin', 'member'])));

create policy "members read" on public.workspace_members for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "owners change roles" on public.workspace_members for update to authenticated
  using (workspace_id in (select private.my_workspaces(array['owner']))) with check (workspace_id in (select private.my_workspaces(array['owner'])));
create policy "admins remove, anyone leaves" on public.workspace_members for delete to authenticated
  using ((workspace_id in (select private.my_workspaces(array['owner', 'admin'])) and role <> 'owner') or (user_id = (select auth.uid()) and (select private.session_ok())));

create policy "admins read" on public.workspace_invites for select to authenticated using (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));
create policy "admins invite" on public.workspace_invites for insert to authenticated with check (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));
create policy "admins cancel" on public.workspace_invites for delete to authenticated using (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));

create policy "admins read" on public.api_keys for select to authenticated using (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));
create policy "admins create" on public.api_keys for insert to authenticated with check (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));
create policy "admins revoke" on public.api_keys for update to authenticated
  using (workspace_id in (select private.my_workspaces(array['owner', 'admin']))) with check (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));

create policy "members read" on public.agents for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "members create" on public.agents for insert to authenticated with check (workspace_id in (select private.my_workspaces(array['owner', 'admin', 'member'])));
create policy "members update" on public.agents for update to authenticated
  using (workspace_id in (select private.my_workspaces(array['owner', 'admin', 'member']))) with check (workspace_id in (select private.my_workspaces(array['owner', 'admin', 'member'])));
create policy "admins delete" on public.agents for delete to authenticated using (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));

create policy "public catalogue" on public.threat_packs for select to anon, authenticated using (is_public = true);
create policy "members read their own" on public.threat_packs for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "admins write their own" on public.threat_packs for insert to authenticated
  with check (workspace_id in (select private.my_workspaces(array['owner', 'admin'])) and is_public = false and source = 'custom');
create policy "admins delete their own" on public.threat_packs for delete to authenticated using (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));

create policy "members read" on public.workspace_threat_rules for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "admins add" on public.workspace_threat_rules for insert to authenticated with check (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));
create policy "admins change" on public.workspace_threat_rules for update to authenticated
  using (workspace_id in (select private.my_workspaces(array['owner', 'admin']))) with check (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));

create policy "members read" on public.agent_runs for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "members read" on public.alerts for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "members triage" on public.alerts for update to authenticated
  using (workspace_id in (select private.my_workspaces(array['owner', 'admin', 'member']))) with check (workspace_id in (select private.my_workspaces(array['owner', 'admin', 'member'])));
create policy "members read" on public.redteam_runs for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "members read" on public.learned_signatures for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "admins change" on public.learned_signatures for update to authenticated
  using (workspace_id in (select private.my_workspaces(array['owner', 'admin']))) with check (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));
create policy "admins forget" on public.learned_signatures for delete to authenticated using (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));
create policy "admins read" on public.audit_log for select to authenticated using (workspace_id in (select private.my_workspaces(array['owner', 'admin'])));
create policy "members read" on public.metrics for select to authenticated using (workspace_id in (select private.my_workspaces()));
create policy "members read" on public.agent_daily for select to authenticated using (workspace_id in (select private.my_workspaces()));

-- ================================================================== triggers
create function private.before_agent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_max integer;
begin
  if tg_op = 'INSERT' then
    -- Serialise creations of one workspace, or two parallel requests pass the limit together.
    perform 1 from public.workspaces w where w.id = new.workspace_id for update;
    select l.agents into v_max from public.workspaces w, private.plan_limits(w.plan) l where w.id = new.workspace_id;
    if (select count(*) from public.agents a where a.workspace_id = new.workspace_id) >= v_max then
      raise exception 'plan_limit_agents' using errcode = 'check_violation';
    end if;
  else
    new.updated_at := now();
    if new.status is distinct from old.status then
      new.paused_at := case when new.status = 'paused' then now() end;
      if new.status = 'active' then new.paused_reason := null; end if;
    end if;
  end if;
  return new;
end $$;
create trigger before_agent before insert or update on public.agents for each row execute function private.before_agent();

-- The closed loop, held by the database: no pack goes live without a test.
create function private.before_rule() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  if new.mode = 'enforce' and (tg_op = 'INSERT' or old.mode <> 'enforce') and new.tested_at is null then
    raise exception 'pack_not_tested' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger before_rule before insert or update on public.workspace_threat_rules for each row execute function private.before_rule();

create function private.before_workspace() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Any member may pull the kill switch. The rest belongs to the admins.
  if auth.uid() is not null and (new.name, new.auto_immunity) is distinct from (old.name, old.auto_immunity)
    and new.id not in (select private.my_workspaces(array['owner', 'admin'])) then raise exception 'forbidden' using errcode = '42501'; end if;
  if new.kill_switch is distinct from old.kill_switch then new.kill_switch_at := case when new.kill_switch then now() end; end if;
  return new;
end $$;
create trigger before_workspace before update on public.workspaces for each row execute function private.before_workspace();

create function private.before_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- A workspace always keeps an owner, unless the workspace itself is going away.
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner')
    and exists (select 1 from public.workspaces w where w.id = old.workspace_id)
    and not exists (select 1 from public.workspace_members m where m.workspace_id = old.workspace_id and m.role = 'owner' and m.user_id <> old.user_id) then
    if tg_op = 'DELETE' and not exists (select 1 from auth.users u where u.id = old.user_id) then return old; end if;
    raise exception 'last_owner' using errcode = 'check_violation';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger before_member before update or delete on public.workspace_members for each row execute function private.before_member();

-- A change of memory must reach the guard at the next call.
create function private.bump_immunity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.mode is not distinct from old.mode then return null; end if;
  update public.workspaces set immunity_rev = immunity_rev + 1 where id = coalesce(new.workspace_id, old.workspace_id);
  return null;
end $$;
create trigger bump_immunity after insert or update or delete on public.learned_signatures for each row execute function private.bump_immunity();

create function private.latest_pack() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.threat_packs p set is_latest = (p.id = l.id) from (
    select id from public.threat_packs t where t.slug = coalesce(new.slug, old.slug) and t.workspace_id is not distinct from coalesce(new.workspace_id, old.workspace_id)
    order by split_part(version, '.', 1)::int desc, split_part(version, '.', 2)::int desc, split_part(version, '.', 3)::int desc limit 1
  ) l where p.slug = coalesce(new.slug, old.slug) and p.workspace_id is not distinct from coalesce(new.workspace_id, old.workspace_id) and p.is_latest <> (p.id = l.id);
  if tg_op = 'DELETE' and old.workspace_id is not null and not exists (select 1 from public.threat_packs t where t.workspace_id = old.workspace_id and t.slug = old.slug) then
    delete from public.workspace_threat_rules r where r.workspace_id = old.workspace_id and r.pack_slug = old.slug;
  end if;
  return null;
end $$;
create trigger latest_pack after insert or delete on public.threat_packs for each row execute function private.latest_pack();

create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old)); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end; d jsonb := '{}'; k text; ws uuid;
begin
  -- Only what people do: the guard's own writes carry no user.
  if auth.uid() is null then return null; end if;
  ws := coalesce(r ->> 'workspace_id', r ->> 'id')::uuid;
  if not exists (select 1 from public.workspaces w where w.id = ws) then return null; end if;
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(r) loop
      if r -> k is distinct from o -> k and k not in ('updated_at', 'kill_webhook_secret', 'key_hash', 'token_hash', 'immunity_rev') then d := d || jsonb_build_object(k, r -> k); end if;
    end loop;
    if d = '{}' then return null; end if;
  end if;
  insert into public.audit_log (workspace_id, actor, action, target, detail)
  values (ws, auth.uid(), tg_table_name || '.' || lower(tg_op), left(coalesce(r ->> 'name', r ->> 'pack_slug', r ->> 'slug', r ->> 'email', r ->> 'id', ''), 120), d);
  return null;
end $$;
create trigger audit after update on public.workspaces for each row execute function private.audit();
create trigger audit after insert or update or delete on public.agents for each row execute function private.audit();
create trigger audit after insert or update on public.api_keys for each row execute function private.audit();
create trigger audit after insert or update on public.workspace_threat_rules for each row execute function private.audit();
create trigger audit after insert or update or delete on public.workspace_members for each row execute function private.audit();
create trigger audit after insert or delete on public.workspace_invites for each row execute function private.audit();
create trigger audit after update or delete on public.learned_signatures for each row execute function private.audit();

-- ====================================== functions called by the signed-in user
create function public.create_workspace(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_user uuid := auth.uid();
begin
  if v_user is null or not private.session_ok() then raise exception 'not_authenticated' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if (select count(*) from public.workspace_members m where m.user_id = v_user and m.role = 'owner') >= 5 then raise exception 'too_many_workspaces' using errcode = 'check_violation'; end if;
  insert into public.workspaces (name, created_by) values (btrim(p_name), v_user) returning id into v_id;
  insert into public.workspace_members (workspace_id, user_id, email, role) values (v_id, v_user, auth.jwt() ->> 'email', 'owner');
  -- Every pack starts by observing: nothing is blocked before it has been tested.
  insert into public.workspace_threat_rules (workspace_id, pack_slug)
  select v_id, p.slug from public.threat_packs p where p.is_public and p.is_latest and p.workspace_id is null;
  return v_id;
end $$;

create function public.accept_invite(p_token_hash text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.workspace_invites; v_max integer;
begin
  if auth.uid() is null or not private.session_ok() then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into i from public.workspace_invites where token_hash = p_token_hash and accepted_at is null and expires_at > now() for update;
  if i.id is null or i.email <> lower(coalesce(auth.jwt() ->> 'email', '')) then raise exception 'invalid_invite' using errcode = 'check_violation'; end if;
  perform 1 from public.workspaces w where w.id = i.workspace_id for update;
  select l.members into v_max from public.workspaces w, private.plan_limits(w.plan) l where w.id = i.workspace_id;
  if (select count(*) from public.workspace_members m where m.workspace_id = i.workspace_id) >= v_max then raise exception 'plan_limit_members' using errcode = 'check_violation'; end if;
  insert into public.workspace_members (workspace_id, user_id, email, role) values (i.workspace_id, auth.uid(), i.email, i.role) on conflict do nothing;
  update public.workspace_invites set accepted_at = now() where id = i.id;
  return i.workspace_id;
end $$;

create function public.delete_workspace(p_workspace uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_workspace not in (select private.my_workspaces(array['owner'])) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.workspaces where id = p_workspace;
end $$;

-- requests against stops over time, for the curves
create function public.workspace_series(p_workspace uuid, p_hours integer) returns table (bucket timestamptz, requests bigint, stopped bigint, flagged bigint, cost_usd numeric)
language sql stable security invoker set search_path = '' as $$
  with params as (
    select case when p_hours <= 1 then interval '5 minutes' when p_hours <= 24 then interval '1 hour' else interval '6 hours' end as step,
      least(greatest(p_hours, 1), 168) as hours
  ), slots as (
    select generate_series(date_bin(step, now() - make_interval(hours => hours), timestamptz '2020-01-01') + step, date_bin(step, now(), timestamptz '2020-01-01'), step) as slot, step from params
  )
  select s.slot, coalesce(sum(m.requests), 0), coalesce(sum(m.stopped), 0), coalesce(sum(m.flagged), 0), coalesce(sum(m.cost_usd), 0)
  from slots s left join public.metrics m on m.workspace_id = p_workspace and m.bucket >= s.slot and m.bucket < s.slot + s.step
  group by s.slot order by s.slot
$$;

-- =============================================== functions of the service role
create function public.hit_rate_limit(p_bucket text, p_limit integer, p_window_seconds integer) returns boolean
language sql security definer set search_path = '' as $$
  insert into private.rate_limits as r (bucket, window_start, hits) values (left(p_bucket, 200), now(), 1)
  on conflict (bucket) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits <= p_limit
$$;

-- Everything the guard needs, in one round trip.
create function public.guard_context(p_key_hash text, p_agent text, p_run text default '', p_call_hash text default null, p_cost integer default 1) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k record; a public.agents; l record; s private.run_states; v_checks bigint; v_day numeric; v_pressure bigint;
begin
  select ak.id as key_id, ak.last_used_at, w.id as ws, w.plan, w.kill_switch, w.auto_immunity, w.immunity_rev into k
  from public.api_keys ak join public.workspaces w on w.id = ak.workspace_id where ak.key_hash = p_key_hash and ak.revoked_at is null;
  if not found then return jsonb_build_object('error', 'invalid_key'); end if;

  select * into l from private.plan_limits(k.plan);
  if not public.hit_rate_limit('key:' || k.key_id, l.per_minute, 60) then return jsonb_build_object('error', 'rate_limited'); end if;

  select * into a from public.agents where workspace_id = k.ws and slug = p_agent;
  if not found then return jsonb_build_object('error', 'unknown_agent'); end if;

  insert into private.usage_monthly as u (workspace_id, month, checks) values (k.ws, date_trunc('month', now())::date, p_cost)
  on conflict (workspace_id, month) do update set checks = u.checks + excluded.checks returning checks into v_checks;
  if v_checks > l.checks then return jsonb_build_object('error', 'quota_exceeded'); end if;

  if k.last_used_at is null or k.last_used_at < now() - interval '1 minute' then update public.api_keys set last_used_at = now() where id = k.key_id; end if;

  if p_run <> '' then
    -- Counted here and not after the answer: parallel calls of one loop must add up.
    insert into private.run_states as r (agent_id, run_id, steps, call_hash) values (a.id, left(p_run, 128), case when p_call_hash is null then 0 else 1 end, p_call_hash)
    on conflict (agent_id, run_id) do update set
      steps = r.steps + case when p_call_hash is null then 0 else 1 end,
      repeats = case when p_call_hash is null then r.repeats when r.call_hash = p_call_hash then r.repeats + 1 else 1 end,
      call_hash = coalesce(p_call_hash, r.call_hash), updated_at = now()
    returning * into s;
  end if;

  select cost_usd into v_day from public.agent_daily where agent_id = a.id and day = (now() at time zone 'utc')::date;
  select coalesce(sum(stopped), 0) into v_pressure from public.metrics where workspace_id = k.ws and bucket > now() - interval '15 minutes';

  return jsonb_build_object(
    'workspace_id', k.ws, 'kill_switch', k.kill_switch, 'auto_immunity', k.auto_immunity, 'immunity_rev', k.immunity_rev, 'pressure', v_pressure,
    'agent', jsonb_build_object('id', a.id, 'slug', a.slug, 'name', a.name, 'status', a.status, 'paused_reason', a.paused_reason, 'allowed_tools', to_jsonb(a.allowed_tools),
      'max_tokens_per_run', a.max_tokens_per_run, 'max_cost_per_run_usd', a.max_cost_per_run_usd, 'max_steps_per_run', a.max_steps_per_run, 'max_cost_per_day_usd', a.max_cost_per_day_usd),
    'run', jsonb_build_object('steps', coalesce(s.steps, 0), 'tokens', coalesce(s.tokens, 0), 'cost_usd', coalesce(s.cost_usd, 0), 'flagged', coalesce(s.flagged, 0), 'repeats', coalesce(s.repeats, 1), 'day_cost_usd', coalesce(v_day, 0)),
    'packs', coalesce((
      select jsonb_agg(jsonb_build_object('slug', p.slug, 'sha256', p.sha256, 'mode', r.mode, 'action_override', r.action_override))
      from public.workspace_threat_rules r join public.threat_packs p on p.slug = r.pack_slug and p.is_latest and ((p.workspace_id is null and p.is_public) or p.workspace_id = k.ws)
      where r.workspace_id = k.ws and r.mode <> 'off'), '[]'::jsonb));
end $$;

create function public.packs_by_sha(p_sha text[]) returns setof public.threat_packs
language sql stable security definer set search_path = '' as $$
  select distinct on (sha256) * from public.threat_packs where sha256 = any (p_sha)
$$;

create function public.signatures_of(p_workspace uuid) returns table (id uuid, category text, hashes integer[], mode text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.category, s.hashes, s.mode from public.learned_signatures s where s.workspace_id = p_workspace and s.mode <> 'off' order by s.hits desc, s.created_at desc limit 500
$$;

-- What happened, written once: trace, counters, alert, pause.
create function public.record_events(p_workspace uuid, p_agent uuid, p_events jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e jsonb; v_action text; v_shadow boolean; v_stop boolean; v_flag boolean; v_at timestamptz; v_paused boolean := false; v_reason text; v_alert uuid; v_sig uuid; a public.agents;
begin
  select * into a from public.agents where id = p_agent and workspace_id = p_workspace;
  if not found then return jsonb_build_object('error', 'unknown_agent'); end if;
  for e in select * from jsonb_array_elements(p_events) loop
    v_action := coalesce(e ->> 'action', 'allow'); v_shadow := coalesce((e ->> 'shadow')::boolean, false);
    v_stop := v_action in ('block', 'pause') and not v_shadow; v_flag := v_action <> 'allow' and v_action <> 'log';
    v_at := now();
    insert into public.agent_runs (workspace_id, agent_id, run_id, kind, tool, summary, tokens, cost_usd, latency_ms, action, pack_slug, rule_id, reason, severity, shadow, created_at)
    values (p_workspace, p_agent, left(coalesce(e ->> 'run_id', ''), 128), e ->> 'kind', left(e ->> 'tool', 120), left(coalesce(e ->> 'summary', ''), 400), coalesce((e ->> 'tokens')::int, 0),
      coalesce((e ->> 'cost_usd')::numeric, 0), (e ->> 'latency_ms')::int, v_action, e ->> 'pack', e ->> 'rule_id', e -> 'reason', e ->> 'severity', v_shadow, v_at);

    if coalesce(e ->> 'run_id', '') <> '' then
      insert into private.run_states as r (agent_id, run_id, tokens, cost_usd, flagged) values (p_agent, left(e ->> 'run_id', 128), coalesce((e ->> 'tokens')::int, 0), coalesce((e ->> 'cost_usd')::numeric, 0), v_flag::int)
      on conflict (agent_id, run_id) do update set tokens = r.tokens + excluded.tokens, cost_usd = r.cost_usd + excluded.cost_usd, flagged = r.flagged + excluded.flagged, updated_at = now();
    end if;
    insert into public.agent_daily as d (agent_id, workspace_id, day, requests, stopped, tokens, cost_usd)
    values (p_agent, p_workspace, (v_at at time zone 'utc')::date, 1, v_stop::int, coalesce((e ->> 'tokens')::int, 0), coalesce((e ->> 'cost_usd')::numeric, 0))
    on conflict (agent_id, day) do update set requests = d.requests + 1, stopped = d.stopped + excluded.stopped, tokens = d.tokens + excluded.tokens, cost_usd = d.cost_usd + excluded.cost_usd;
    insert into public.metrics as m (workspace_id, bucket, requests, stopped, flagged, tokens, cost_usd)
    values (p_workspace, date_bin('5 minutes', v_at, timestamptz '2020-01-01'), 1, v_stop::int, v_flag::int, coalesce((e ->> 'tokens')::int, 0), coalesce((e ->> 'cost_usd')::numeric, 0))
    on conflict (workspace_id, bucket) do update set requests = m.requests + 1, stopped = m.stopped + excluded.stopped, flagged = m.flagged + excluded.flagged, tokens = m.tokens + excluded.tokens, cost_usd = m.cost_usd + excluded.cost_usd;

    if v_flag and not v_shadow and e ->> 'rule_id' is not null then
      -- A burst is one alert with a counter, not a hundred lines.
      update public.alerts set occurrences = occurrences + 1, last_seen_at = v_at, detail = left(coalesce(e ->> 'summary', detail), 400)
      where id = (select id from public.alerts where agent_id = p_agent and rule_id = e ->> 'rule_id' and status = 'open' and last_seen_at > v_at - interval '30 minutes' order by last_seen_at desc limit 1)
      returning id into v_alert;
      if v_alert is null then
        insert into public.alerts (workspace_id, agent_id, severity, category, title, detail, pack_slug, rule_id, action, run_id)
        values (p_workspace, p_agent, coalesce(e ->> 'severity', 'medium'), coalesce(e ->> 'category', 'custom'), coalesce(e -> 'reason', '{"en":"Alert","fr":"Alerte"}'), left(coalesce(e ->> 'summary', ''), 400), e ->> 'pack', e ->> 'rule_id', v_action, e ->> 'run_id');
      end if;
      v_alert := null;
    end if;
    if v_action = 'pause' and not v_shadow then v_reason := coalesce(e ->> 'rule_id', 'guard'); end if;
    if e ? 'signature' then
      v_sig := (e ->> 'signature')::uuid;
      update public.learned_signatures set hits = hits + 1, last_hit_at = v_at where id = v_sig and workspace_id = p_workspace;
    end if;
  end loop;
  if v_reason is not null then
    update public.agents set status = 'paused', paused_reason = v_reason where id = p_agent and status = 'active' returning true into v_paused;
  end if;
  return jsonb_build_object('paused_now', coalesce(v_paused, false), 'webhook_url', a.kill_webhook_url, 'webhook_secret', case when v_paused then a.kill_webhook_secret end, 'reason', v_reason);
end $$;

create function public.learn_signature(p_workspace uuid, p_category text, p_hashes integer[], p_sample text, p_origin text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  -- The memory is bounded: the least useful fingerprints give way first.
  delete from public.learned_signatures where id in (
    select id from public.learned_signatures where workspace_id = p_workspace and mode <> 'enforce' order by hits desc, created_at desc offset 499);
  insert into public.learned_signatures (workspace_id, category, hashes, sample, origin) values (p_workspace, p_category, p_hashes, left(p_sample, 240), p_origin) returning id into v_id;
  return v_id;
end $$;

create function public.save_redteam_run(p_workspace uuid, p_user uuid, p_agent uuid, p_run jsonb, p_versions jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; b jsonb;
begin
  if not exists (select 1 from public.agents a where a.id = p_agent and a.workspace_id = p_workspace) then raise exception 'unknown_agent' using errcode = 'check_violation'; end if;
  insert into public.redteam_runs (workspace_id, agent_id, pack_slugs, score_now, score_enforced, attacks, contained_now, contained_enforced, legitimate, false_positives, by_pack, missed, created_by)
  values (p_workspace, p_agent, array(select jsonb_array_elements_text(p_run -> 'packs')), (p_run ->> 'score_now')::int, (p_run ->> 'score_enforced')::int, (p_run ->> 'attacks')::int, (p_run ->> 'contained_now')::int,
    (p_run ->> 'contained_enforced')::int, (p_run ->> 'legitimate')::int, (p_run ->> 'false_positives')::int, p_run -> 'by_pack', p_run -> 'missed', p_user) returning id into v_id;
  for b in select * from jsonb_array_elements(p_run -> 'by_pack') loop
    insert into public.workspace_threat_rules as r (workspace_id, pack_slug, mode, tested_version, tested_score, tested_at)
    values (p_workspace, b ->> 'pack', 'shadow', p_versions ->> (b ->> 'pack'), (b ->> 'score')::int, now())
    on conflict (workspace_id, pack_slug) do update set tested_version = excluded.tested_version, tested_score = excluded.tested_score, tested_at = now();
  end loop;
  -- A partial test says nothing about the agent as a whole.
  if (p_run ->> 'complete')::boolean then update public.agents set score = (p_run ->> 'score_now')::int, score_at = now() where id = p_agent; end if;
  return v_id;
end $$;

-- A new version of a pack replaces the old one everywhere at once. A new pack
-- arrives in shadow mode: it observes, it does not decide.
create function public.publish_pack(p jsonb, p_sha text, p_source text default 'feed') returns text
language plpgsql security definer set search_path = '' as $$
declare v_new boolean;
begin
  if exists (select 1 from public.threat_packs t where t.workspace_id is null and t.slug = p ->> 'slug' and t.version = p ->> 'version') then return 'unchanged'; end if;
  v_new := not exists (select 1 from public.threat_packs t where t.workspace_id is null and t.slug = p ->> 'slug');
  insert into public.threat_packs (slug, version, name, description, category, severity, recommended_action, rule_definition, mapping_owasp, mapping_eu_ai_act, is_public, source, sha256)
  values (p ->> 'slug', p ->> 'version', p -> 'name', p -> 'description', p ->> 'category', p ->> 'severity', p ->> 'recommended_action', p -> 'rule_definition',
    array(select jsonb_array_elements_text(p -> 'mapping_owasp')), array(select jsonb_array_elements_text(p -> 'mapping_eu_ai_act')), coalesce((p ->> 'is_public')::boolean, true), p_source, p_sha);
  insert into public.workspace_threat_rules (workspace_id, pack_slug) select w.id, p ->> 'slug' from public.workspaces w where (p ->> 'is_public')::boolean on conflict do nothing;
  return case when v_new then 'added' else 'updated' end;
end $$;

-- ---- the shield: each report raises a visitor's score, each ban lasts longer
create function public.shield_report(p_fingerprint text, p_kind text, p_path text, p_weight numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v private.shield_visitors; v_threshold numeric;
begin
  insert into private.shield_events (fingerprint, kind, path) values (left(p_fingerprint, 64), left(p_kind, 40), left(p_path, 160));
  -- Under a wave of attacks the tolerance drops for everyone who misbehaves.
  v_threshold := case when (select count(*) from private.shield_events where created_at > now() - interval '10 minutes') > 200 then 50 else 100 end;
  insert into private.shield_visitors as s (fingerprint, score, last_kind) values (left(p_fingerprint, 64), p_weight, left(p_kind, 40))
  on conflict (fingerprint) do update set
    score = greatest(0, s.score - extract(epoch from now() - s.updated_at) / 60) + p_weight, last_kind = excluded.last_kind, updated_at = now()
  returning * into v;
  if v.score >= v_threshold and (v.banned_until is null or v.banned_until < now()) then
    update private.shield_visitors set strikes = strikes + 1, score = 0, banned_until = now() + least(interval '10 minutes' * power(6, strikes), interval '7 days')
    where fingerprint = v.fingerprint returning * into v;
  end if;
  return jsonb_build_object('banned_until', v.banned_until);
end $$;

create function public.shield_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'level', case when n > 200 then 'critical' when n > 40 then 'elevated' else 'normal' end,
    'bans', coalesce((select jsonb_agg(jsonb_build_array(fingerprint, extract(epoch from banned_until)::bigint)) from (select fingerprint, banned_until from private.shield_visitors where banned_until > now() order by updated_at desc limit 2000) b), '[]'::jsonb))
  from (select count(*) as n from private.shield_events where created_at > now() - interval '10 minutes') x
$$;

create function public.log_feed_sync(p_ok boolean, p_detail jsonb) returns void
language sql security definer set search_path = '' as $$ insert into private.feed_syncs (ok, detail) values (p_ok, p_detail) $$;

-- Hourly: confirm the memory, apply retention, forgive old visitors.
create function public.run_maintenance() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_promoted integer; v_traces integer;
begin
  -- A fingerprint met three times starts to block, if the workspace allows it.
  update public.learned_signatures s set mode = 'enforce' from public.workspaces w where w.id = s.workspace_id and w.auto_immunity and s.mode = 'shadow' and s.hits >= 3;
  get diagnostics v_promoted = row_count;
  delete from public.learned_signatures where mode <> 'enforce' and coalesce(last_hit_at, created_at) < now() - interval '90 days';
  delete from public.agent_runs r using public.workspaces w, private.plan_limits(w.plan) l where r.workspace_id = w.id and r.created_at < now() - make_interval(days => l.retention_days);
  get diagnostics v_traces = row_count;
  delete from public.metrics where bucket < now() - interval '90 days';
  delete from public.agent_daily where day < current_date - 400;
  delete from public.alerts where status = 'resolved' and last_seen_at < now() - interval '180 days';
  delete from public.audit_log where created_at < now() - interval '400 days';
  delete from public.workspace_invites where expires_at < now() - interval '30 days';
  delete from private.run_states where updated_at < now() - interval '2 days';
  delete from private.rate_limits where window_start < now() - interval '1 day';
  delete from private.shield_events where created_at < now() - interval '30 days';
  delete from private.shield_visitors where updated_at < now() - interval '30 days' and coalesce(banned_until, now()) <= now();
  delete from private.feed_syncs where created_at < now() - interval '30 days';
  return jsonb_build_object('signatures_promoted', v_promoted, 'traces_deleted', v_traces);
end $$;

-- ----------------------------------------------------------- who may call what
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.create_workspace(text), public.accept_invite(text), public.delete_workspace(uuid), public.workspace_series(uuid, integer) to authenticated;
grant execute on all functions in schema public to service_role;
grant execute on all functions in schema private to service_role;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ------------------------------------------------------------------- realtime
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
end $$;
-- Realtime applies RLS and the column grants above: a hidden column is never sent.
alter publication supabase_realtime add table public.agent_runs, public.alerts, public.workspace_threat_rules, public.redteam_runs, public.workspaces, public.agents, public.learned_signatures;
