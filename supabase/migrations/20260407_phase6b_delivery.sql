alter table public.app_settings
add column if not exists delivery_settings_json text not null default '{}';

create table if not exists public.proposal_deliveries (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  proposal_id text not null references public.proposals(id) on delete cascade,
  proposal_version_id text not null references public.proposal_versions(id) on delete cascade,
  delivery_mode text not null check (
    delivery_mode in ('attachment_only', 'secure_link_only', 'attachment_and_link')
  ),
  recipient_email text not null,
  subject_snapshot text not null default '',
  body_snapshot text not null default '',
  secure_token text not null default '',
  public_url_snapshot text not null default '',
  token_status text not null default 'active' check (
    token_status in ('active', 'revoked', 'expired')
  ),
  token_expires_at text not null default '',
  sent_at text not null default '',
  opened_at text not null default '',
  viewed_at text not null default '',
  status text not null default 'pending' check (
    status in ('pending', 'sent', 'failed', 'opened', 'viewed')
  ),
  delivery_snapshot_json text not null default '{}',
  sender_user_id text not null default '',
  sender_display_name_snapshot text not null default '',
  reply_to_email_snapshot text not null default '',
  error_message text not null default '',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.proposal_deliveries
add column if not exists public_url_snapshot text not null default '';

create index if not exists idx_proposal_deliveries_workspace_updated_at
  on public.proposal_deliveries(workspace_id, updated_at desc);
create index if not exists idx_proposal_deliveries_proposal_id
  on public.proposal_deliveries(proposal_id, created_at desc);
create index if not exists idx_proposal_deliveries_token
  on public.proposal_deliveries(secure_token);

drop trigger if exists set_proposal_deliveries_updated_at on public.proposal_deliveries;
create trigger set_proposal_deliveries_updated_at
before update on public.proposal_deliveries
for each row execute function public.set_updated_at();

alter table public.proposal_deliveries enable row level security;

create policy "workspace scoped read"
on public.proposal_deliveries
for select using (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped write"
on public.proposal_deliveries
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));
