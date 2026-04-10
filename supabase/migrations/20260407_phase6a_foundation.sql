create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.app_is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_memberships membership
    where membership.workspace_id = target_workspace_id
      and membership.auth_user_id = auth.uid()
      and membership.deleted_at is null
  );
$$;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_auth_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.workspace_memberships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'sales', 'operations')),
  deleted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (workspace_id, auth_user_id)
);

create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null check (role in ('admin', 'sales', 'operations')),
  deleted_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.clients (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_name text not null,
  current_cleaning_provider text not null default '',
  referred_by text not null default '',
  notes text not null default '',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.contacts (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id text not null references public.clients(id) on delete cascade,
  name text not null,
  title text not null default '',
  phone text not null default '',
  email text not null default '',
  is_primary boolean not null default false,
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.locations (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id text not null references public.clients(id) on delete cascade,
  service_address text not null,
  billing_address text not null default '',
  building_type text not null default '',
  square_footage integer,
  notes text not null default '',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.walkthroughs (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  client_id text not null references public.clients(id) on delete cascade,
  location_id text not null references public.locations(id) on delete cascade,
  proposal_draft_id text not null default '',
  status text not null,
  condition_overall text not null default '',
  building_type text not null default '',
  square_footage integer,
  current_cleaning_provider text not null default '',
  referred_by text not null default '',
  frequency_type text not null default '',
  frequency_custom text not null default '',
  general_notes text not null default '',
  internal_notes text not null default '',
  client_facing_notes text not null default '',
  pricing_notes text not null default '',
  pricing_draft_json text not null default '{}',
  pricing_assistant_json text not null default '{}',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.walkthrough_areas (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  walkthrough_id text not null references public.walkthroughs(id) on delete cascade,
  area_type text not null,
  count integer,
  floor_type text not null default '',
  notes text not null default '',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.proposals (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  proposal_number text not null,
  client_id text not null references public.clients(id) on delete cascade,
  location_id text not null references public.locations(id) on delete cascade,
  walkthrough_id text not null references public.walkthroughs(id) on delete cascade,
  current_version_id text not null default '',
  status text not null,
  lost_reason_note text not null default '',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.proposal_versions (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  proposal_id text not null references public.proposals(id) on delete cascade,
  version_number integer not null,
  template_type text not null default '',
  proposal_length_type text not null default '',
  service_type text not null default '',
  frequency text not null default '',
  frequency_custom text not null default '',
  start_date text not null default '',
  expiration_date text not null default '',
  base_price numeric,
  one_time_price numeric,
  startup_fee numeric,
  consumables_charge numeric,
  add_ons_total numeric,
  discount_type text not null default 'fixed',
  discount_value numeric,
  discount_reason text not null default '',
  tax_enabled boolean not null default false,
  tax_rate numeric,
  monthly_total numeric,
  one_time_total numeric,
  internal_breakdown_json text not null default '{}',
  scope_summary text not null default '',
  scope_structured_json text not null default '[]',
  client_notes text not null default '',
  internal_notes text not null default '',
  terms_template_id text not null default '',
  terms_title_snapshot text not null default '',
  terms_body_snapshot text not null default '',
  draft_snapshot_json text not null default '{}',
  version_snapshot_json text not null default '{}',
  preview_snapshot_json text not null default '{}',
  pdf_blob_ref text not null default '',
  pdf_generated_at text not null default '',
  signed_pdf_blob_ref text not null default '',
  signed_pdf_generated_at text not null default '',
  signer_name_snapshot text not null default '',
  signer_email_snapshot text not null default '',
  is_locked boolean not null default false,
  sent_at text not null default '',
  signed_at text not null default '',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.proposal_add_ons (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  proposal_version_id text not null references public.proposal_versions(id) on delete cascade,
  type text not null default '',
  label text not null,
  description text not null default '',
  amount numeric,
  quantity numeric,
  unit text not null default '',
  included_in_client_view boolean not null default true,
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.terms_templates (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  active boolean not null default true,
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.reminders (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  proposal_id text not null references public.proposals(id) on delete cascade,
  due_date text not null,
  note text not null default '',
  completed boolean not null default false,
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.signatures (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  proposal_id text not null references public.proposals(id) on delete cascade,
  proposal_version_id text not null references public.proposal_versions(id) on delete cascade,
  signer_name text not null,
  signer_email text not null default '',
  signer_title text not null default '',
  signature_image_ref text not null default '',
  signed_at text not null default '',
  method text not null default 'tablet-signature-pad',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.onboarding_details (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  proposal_id text not null references public.proposals(id) on delete cascade,
  proposal_version_id text not null references public.proposal_versions(id) on delete cascade,
  preferred_start_date text not null default '',
  alarm_entry_notes text not null default '',
  special_instructions text not null default '',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.app_settings (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_name text not null,
  logo_ref text not null default '',
  brand_colors_json text not null default '{}',
  footer_text text not null default '',
  sender_email text not null default '',
  proposal_defaults_json text not null default '{}',
  signature_settings_json text not null default '{}',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.audit_logs (
  id text primary key,
  cloud_uuid uuid not null default gen_random_uuid() unique,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  entity_type text not null,
  entity_id text not null,
  action text not null,
  details_json text not null default '{}',
  deleted_at timestamptz,
  synced_at timestamptz,
  last_modified_by uuid references auth.users(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_workspace_memberships_auth_user_id
  on public.workspace_memberships(auth_user_id);
create index if not exists idx_user_profiles_workspace_id
  on public.user_profiles(workspace_id);
create index if not exists idx_clients_workspace_updated_at
  on public.clients(workspace_id, updated_at desc);
create index if not exists idx_contacts_workspace_updated_at
  on public.contacts(workspace_id, updated_at desc);
create index if not exists idx_locations_workspace_updated_at
  on public.locations(workspace_id, updated_at desc);
create index if not exists idx_walkthroughs_workspace_updated_at
  on public.walkthroughs(workspace_id, updated_at desc);
create index if not exists idx_walkthrough_areas_workspace_updated_at
  on public.walkthrough_areas(workspace_id, updated_at desc);
create index if not exists idx_proposals_workspace_updated_at
  on public.proposals(workspace_id, updated_at desc);
create index if not exists idx_proposal_versions_workspace_updated_at
  on public.proposal_versions(workspace_id, updated_at desc);
create index if not exists idx_proposal_add_ons_workspace_updated_at
  on public.proposal_add_ons(workspace_id, updated_at desc);
create index if not exists idx_terms_templates_workspace_updated_at
  on public.terms_templates(workspace_id, updated_at desc);
create index if not exists idx_reminders_workspace_updated_at
  on public.reminders(workspace_id, updated_at desc);
create index if not exists idx_signatures_workspace_updated_at
  on public.signatures(workspace_id, updated_at desc);
create index if not exists idx_onboarding_details_workspace_updated_at
  on public.onboarding_details(workspace_id, updated_at desc);
create index if not exists idx_app_settings_workspace_updated_at
  on public.app_settings(workspace_id, updated_at desc);
create index if not exists idx_audit_logs_workspace_updated_at
  on public.audit_logs(workspace_id, updated_at desc);

create trigger set_workspaces_updated_at
before update on public.workspaces
for each row execute function public.set_updated_at();
create trigger set_workspace_memberships_updated_at
before update on public.workspace_memberships
for each row execute function public.set_updated_at();
create trigger set_user_profiles_updated_at
before update on public.user_profiles
for each row execute function public.set_updated_at();
create trigger set_clients_updated_at
before update on public.clients
for each row execute function public.set_updated_at();
create trigger set_contacts_updated_at
before update on public.contacts
for each row execute function public.set_updated_at();
create trigger set_locations_updated_at
before update on public.locations
for each row execute function public.set_updated_at();
create trigger set_walkthroughs_updated_at
before update on public.walkthroughs
for each row execute function public.set_updated_at();
create trigger set_walkthrough_areas_updated_at
before update on public.walkthrough_areas
for each row execute function public.set_updated_at();
create trigger set_proposals_updated_at
before update on public.proposals
for each row execute function public.set_updated_at();
create trigger set_proposal_versions_updated_at
before update on public.proposal_versions
for each row execute function public.set_updated_at();
create trigger set_proposal_add_ons_updated_at
before update on public.proposal_add_ons
for each row execute function public.set_updated_at();
create trigger set_terms_templates_updated_at
before update on public.terms_templates
for each row execute function public.set_updated_at();
create trigger set_reminders_updated_at
before update on public.reminders
for each row execute function public.set_updated_at();
create trigger set_signatures_updated_at
before update on public.signatures
for each row execute function public.set_updated_at();
create trigger set_onboarding_details_updated_at
before update on public.onboarding_details
for each row execute function public.set_updated_at();
create trigger set_app_settings_updated_at
before update on public.app_settings
for each row execute function public.set_updated_at();
create trigger set_audit_logs_updated_at
before update on public.audit_logs
for each row execute function public.set_updated_at();

alter table public.workspaces enable row level security;
alter table public.workspace_memberships enable row level security;
alter table public.user_profiles enable row level security;
alter table public.clients enable row level security;
alter table public.contacts enable row level security;
alter table public.locations enable row level security;
alter table public.walkthroughs enable row level security;
alter table public.walkthrough_areas enable row level security;
alter table public.proposals enable row level security;
alter table public.proposal_versions enable row level security;
alter table public.proposal_add_ons enable row level security;
alter table public.terms_templates enable row level security;
alter table public.reminders enable row level security;
alter table public.signatures enable row level security;
alter table public.onboarding_details enable row level security;
alter table public.app_settings enable row level security;
alter table public.audit_logs enable row level security;

create policy "workspace members can view workspaces"
on public.workspaces
for select
using (public.app_is_workspace_member(id));

create policy "owners can insert workspaces"
on public.workspaces
for insert
with check (owner_auth_user_id = auth.uid());

create policy "workspace members can update workspaces"
on public.workspaces
for update
using (public.app_is_workspace_member(id))
with check (public.app_is_workspace_member(id));

create policy "workspace members can view memberships"
on public.workspace_memberships
for select
using (public.app_is_workspace_member(workspace_id));

create policy "workspace members can manage memberships"
on public.workspace_memberships
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "users can view their own or workspace profiles"
on public.user_profiles
for select
using (auth_user_id = auth.uid() or public.app_is_workspace_member(workspace_id));

create policy "users can insert their own profile"
on public.user_profiles
for insert
with check (auth_user_id = auth.uid() and public.app_is_workspace_member(workspace_id));

create policy "workspace members can update profiles"
on public.user_profiles
for update
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.clients
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.clients
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.contacts
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.contacts
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.locations
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.locations
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.walkthroughs
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.walkthroughs
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.walkthrough_areas
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.walkthrough_areas
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.proposals
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.proposals
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.proposal_versions
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.proposal_versions
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.proposal_add_ons
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.proposal_add_ons
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.terms_templates
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.terms_templates
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.reminders
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.reminders
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.signatures
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.signatures
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.onboarding_details
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.onboarding_details
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.app_settings
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.app_settings
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));

create policy "workspace scoped read"
on public.audit_logs
for select using (public.app_is_workspace_member(workspace_id));
create policy "workspace scoped write"
on public.audit_logs
for all
using (public.app_is_workspace_member(workspace_id))
with check (public.app_is_workspace_member(workspace_id));
