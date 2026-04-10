alter table public.proposal_deliveries
add column if not exists signing_started_at text not null default '',
add column if not exists signed_at text not null default '',
add column if not exists signed_artifact_ref text not null default '';

alter table public.proposal_deliveries
drop constraint if exists proposal_deliveries_status_check;

alter table public.proposal_deliveries
add constraint proposal_deliveries_status_check check (
  status in ('pending', 'sent', 'failed', 'opened', 'viewed', 'signing_started', 'signed')
);

create index if not exists idx_proposal_deliveries_signed_at
  on public.proposal_deliveries(workspace_id, signed_at desc);

alter table public.signatures
add column if not exists proposal_delivery_id text not null default '',
add column if not exists delivery_token_snapshot text not null default '',
add column if not exists source text not null default 'tablet';

alter table public.signatures
drop constraint if exists signatures_source_check;

alter table public.signatures
add constraint signatures_source_check check (
  source in ('tablet', 'remote')
);

create index if not exists idx_signatures_delivery_id
  on public.signatures(proposal_delivery_id);

insert into storage.buckets (id, name, public)
values ('proposal-artifacts', 'proposal-artifacts', false)
on conflict (id) do nothing;
