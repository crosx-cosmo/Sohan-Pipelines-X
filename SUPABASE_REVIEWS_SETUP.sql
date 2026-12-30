-- SPX 004. One durable review per completed booking. Install after 001–003.
-- Keep legacy rows private until the owner has verified their provenance.
begin;
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id text unique not null,
  booking_uuid uuid references public.bookings(id) on delete set null,
  customer_name text not null,
  customer_role text not null,
  locality text not null,
  service_name text not null,
  booking_status text not null,
  work_date text,
  rating integer not null check (rating between 1 and 5),
  metrics jsonb not null,
  headline text not null,
  comment text not null,
  highlights text[] not null default '{}',
  would_recommend boolean not null,
  helpful_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.reviews
  add column if not exists version integer not null default 1,
  add column if not exists moderation_state text not null default 'pending',
  add column if not exists verified_at timestamptz,
  add column if not exists deleted_at timestamptz;
alter table public.reviews enable row level security;
revoke all on public.reviews from public,anon,authenticated;
drop policy if exists "Allow public read of verified reviews" on public.reviews;
drop policy if exists "Allow public submission of verified booking reviews" on public.reviews;
drop policy if exists "Allow public update of verified booking reviews" on public.reviews;
create index if not exists spx_visible_reviews on public.reviews(created_at desc,id desc)
  where moderation_state='approved' and verified_at is not null and deleted_at is null;

create table if not exists sohan_private.review_commands (
  request_id uuid primary key, fingerprint bytea not null,
  review_id uuid not null references public.reviews(id) on delete cascade,
  version integer not null, created_at timestamptz not null default now()
);
create table if not exists sohan_private.votes (
  review_id uuid not null references public.reviews(id) on delete cascade,
  device bytea not null, created_at timestamptz not null default now(),
  primary key(review_id,device)
);
create table if not exists sohan_private.review_clock(
  singleton boolean primary key default true check(singleton), revision bigint not null default 0
);
insert into sohan_private.review_clock default values on conflict do nothing;
alter table sohan_private.review_commands enable row level security;
alter table sohan_private.votes enable row level security;
alter table sohan_private.review_clock enable row level security;
create or replace function sohan_private.review_changed() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update sohan_private.review_clock set revision=revision+1;
  return null;
end $$;
revoke all on function sohan_private.review_changed() from public,anon,authenticated;
create or replace trigger spx_review_changed after insert or update or delete on public.reviews
for each statement execute function sohan_private.review_changed();

create or replace view sohan_private.visible_reviews as
  select r.* from public.reviews r join public.bookings b on b.id=r.booking_uuid
  where r.moderation_state='approved' and r.verified_at is not null and r.deleted_at is null
    and b.status='completed' and r.booking_id=b.booking_id;

-- Only project public fields. Never expose the private booking reference or a full name.
create or replace function sohan_private.review_json(r public.reviews, voter uuid default null)
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object(
    'id',r.id,'version',r.version,'customerName',left(r.customer_name,1)||'.',
    'customerRole',r.customer_role,'serviceName',r.service_name,'workDate',r.work_date,
    'rating',r.rating,'metrics',r.metrics,'headline',r.headline,'comment',r.comment,
    'highlights',r.highlights,'wouldRecommend',r.would_recommend,'helpfulCount',r.helpful_count,
    'verifiedWorkOrder',true,'createdAt',r.created_at,'updatedAt',r.updated_at,
    'voted',voter is not null and exists(
      select 1 from sohan_private.votes v where v.review_id=r.id
        and v.device=sha256(convert_to(r.id::text||voter::text,'UTF8'))
    )
  )
$$;

create or replace function public.review_action(payload jsonb,p_scope text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  action text := payload->>'action';
  visits record;
  saved public.reviews;
  command sohan_private.review_commands;
  input_hash bytea := sha256(convert_to(payload::text,'UTF8'));
  key_id uuid;
  viewer uuid;
  tag text;
  completed_on text;
  scores jsonb := payload->'metrics';
  required_metrics text[] := array['workmanship','punctuality','pricingTransparency','siteCleanliness','technicianCourtesy','materialQuality'];
  same_vote boolean;
begin
  if not sohan_private.permit(p_scope,'reviews',40) then return '{"limited":true}'; end if;
  if action='vote' then
    viewer := (payload->>'voter')::uuid;
    if viewer is null then raise sqlstate 'PT422' using message='Missing voter'; end if;
    select r.* into saved from public.reviews r join sohan_private.visible_reviews v on v.id=r.id
      where r.id=(payload->>'id')::uuid for update of r;
    if not found then raise sqlstate 'PT409' using message='Review unavailable'; end if;
    insert into sohan_private.votes(review_id,device)
      values(saved.id,sha256(convert_to(saved.id::text||viewer::text,'UTF8')))
      on conflict do nothing;
    same_vote := not found;
    if not same_vote then
      update public.reviews set helpful_count=helpful_count+1 where id=saved.id returning * into saved;
    end if;
    return jsonb_build_object('id',saved.id,'alreadyVoted',same_vote,'helpfulCount',saved.helpful_count);
  end if;

  -- Lock the booking even on the first submission when there is no review row to lock.
  select b.id,b.booking_id,c.full_name,s.name as service_name
    into visits from public.bookings b join public.customers c on c.id=b.customer_id
    join public.services s on s.id=b.service_id
    where b.status='completed' and b.booking_id=upper(trim(payload->>'bookingId'))
      and sohan_private.phone(c.phone)=sohan_private.phone(payload->>'phone') for update of b;
  if not found then return '{"denied":true}'; end if;
  select * into saved from public.reviews where booking_id=visits.booking_id for update;
  if saved.id is not null and (saved.moderation_state<>'approved' or saved.booking_uuid is distinct from visits.id or saved.verified_at is null)
    then return '{"denied":true}'; end if;
  select ((max(created_at) at time zone 'Asia/Kolkata')::date)::text into completed_on
    from public.booking_status_history where booking_id=visits.id and status='completed';
  if action='eligible' then
    return jsonb_build_object('serviceName',visits.service_name,'workDate',completed_on,
      'customerName',left(visits.full_name,1)||'.','version',coalesce(saved.version,0),
      'review',case when saved.id is not null and saved.deleted_at is null then sohan_private.review_json(saved) end);
  end if;

  key_id := (payload->>'requestId')::uuid;
  if key_id is null or action is null or action not in ('save','delete') then
    raise sqlstate 'PT422' using message='Invalid action';
  end if;
  select * into command from sohan_private.review_commands where request_id=key_id;
  if found then
    if command.fingerprint<>input_hash or command.version is distinct from saved.version
      or command.review_id is distinct from saved.id then raise sqlstate 'PT409' using message='Request superseded'; end if;
    if action='delete' then return '{"deleted":true}'; end if;
    return jsonb_build_object('review',sohan_private.review_json(saved));
  end if;
  if coalesce(saved.version,0) is distinct from (payload->>'version')::integer
    then raise sqlstate 'PT409' using message='Review changed'; end if;

  if action='delete' then
    if saved.id is null or saved.deleted_at is not null then raise sqlstate 'PT409' using message='Review missing'; end if;
    update public.reviews set deleted_at=now(),updated_at=now(),version=version+1
      where id=saved.id returning * into saved;
  else
    if coalesce(payload->>'rating','') !~ '^[1-5]$' or jsonb_typeof(payload->'rating')<>'number'
      or coalesce(jsonb_typeof(scores),'')<>'object' or not (scores ?& required_metrics)
      or (scores - required_metrics)<>'{}'::jsonb
      or coalesce(length(trim(payload->>'headline')),0) not between 1 and 140
      or coalesce(length(trim(payload->>'comment')),0) not between 10 and 1200
      or coalesce(length(trim(payload->>'customerRole')),0) not between 1 and 60
      or coalesce(jsonb_typeof(payload->'wouldRecommend'),'')<>'boolean'
      or coalesce(jsonb_typeof(payload->'highlights'),'')<>'array' or jsonb_array_length(payload->'highlights')>8
      then raise sqlstate 'PT422' using message='Review fields invalid'; end if;
    foreach tag in array required_metrics loop
      if jsonb_typeof(scores->tag)<>'number' or coalesce(scores->>tag,'') !~ '^[1-5]$'
        then raise sqlstate 'PT422' using message='Score invalid'; end if;
    end loop;
    insert into public.reviews as original (
      booking_id,booking_uuid,customer_name,customer_role,locality,service_name,booking_status,
      work_date,rating,metrics,headline,comment,highlights,would_recommend,verified_at,moderation_state
    ) values (
      visits.booking_id,visits.id,left(visits.full_name,1)||'.',payload->>'customerRole','',visits.service_name,'completed',
      completed_on,(payload->>'rating')::integer,scores,payload->>'headline',payload->>'comment',
      array(select jsonb_array_elements_text(payload->'highlights')),(payload->>'wouldRecommend')::boolean,now(),'approved'
    ) on conflict (booking_id) do update set
      customer_name=excluded.customer_name,customer_role=excluded.customer_role,service_name=excluded.service_name,
      work_date=excluded.work_date,rating=excluded.rating,metrics=excluded.metrics,headline=excluded.headline,
      comment=excluded.comment,highlights=excluded.highlights,would_recommend=excluded.would_recommend,
      updated_at=now(),verified_at=now(),deleted_at=null,version=original.version+1
    returning * into saved;
  end if;
  insert into sohan_private.review_commands(request_id,fingerprint,review_id,version)
    values(key_id,input_hash,saved.id,saved.version);
  if action='delete' then return '{"deleted":true}'; end if;
  return jsonb_build_object('review',sohan_private.review_json(saved));
end $$;
revoke all on function public.review_action(jsonb,text) from public,anon,authenticated;
grant execute on function public.review_action(jsonb,text) to service_role;

create or replace function public.review_page(options jsonb,p_scope text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  page_size int := greatest(1,least(30,coalesce((options->>'limit')::integer,10)));
  ordering text := coalesce(options->>'sort','newest');
  after_row jsonb := options->'cursor';
  viewer uuid := (options->>'voter')::uuid;
  revision_id bigint;
  response jsonb;
begin
  if not sohan_private.permit(p_scope,'review_page',180) then return '{"limited":true}'; end if;
  select revision into revision_id from sohan_private.review_clock;
  if after_row is not null and revision_id is distinct from (after_row->>'revision')::bigint
    then raise sqlstate 'PT409' using message='Refresh feed'; end if;
  with eligible as materialized (
    select v.*,case ordering when 'highest' then v.rating when 'lowest' then -v.rating
      when 'helpful' then v.helpful_count else 0 end as priority
    from sohan_private.visible_reviews v
  ), matched as (
    select id,priority,created_at from eligible
    where (options->>'rating' is null or rating=(options->>'rating')::int)
      and (options->>'service' is null or service_name=options->>'service')
      and (options->>'highlight' is null or options->>'highlight'=any(highlights))
      and (options->>'q' is null or strpos(lower(concat_ws(' ',headline,comment,service_name,customer_role,
        array_to_string(highlights,' '))),lower(options->>'q'))>0)
  ), limited as (
    select * from matched where after_row is null
      or (priority,created_at,id)<((after_row->>'rank')::int,(after_row->>'date')::timestamptz,(after_row->>'id')::uuid)
    order by priority desc,created_at desc,id desc limit page_size+1
  ), visible as (
    select * from limited order by priority desc,created_at desc,id desc limit page_size
  ), tags as (
    select tag,count(*) as uses from eligible cross join lateral unnest(highlights) tag
    group by tag order by uses desc,tag limit 8
  ), stats as (
    select jsonb_build_object(
      'totalReviews',count(*),'averageRating',round(avg(rating),2),
      'recommendationRate',round(100.0*count(*) filter(where would_recommend)/nullif(count(*),0)),
      'starCounts',jsonb_build_object('1',count(*) filter(where rating=1),'2',count(*) filter(where rating=2),
        '3',count(*) filter(where rating=3),'4',count(*) filter(where rating=4),'5',count(*) filter(where rating=5)),
      'pillarAverages',jsonb_build_object(
        'workmanship',round(avg((metrics->>'workmanship')::int),2),
        'punctuality',round(avg((metrics->>'punctuality')::int),2),
        'pricingTransparency',round(avg((metrics->>'pricingTransparency')::int),2),
        'siteCleanliness',round(avg((metrics->>'siteCleanliness')::int),2),
        'technicianCourtesy',round(avg((metrics->>'technicianCourtesy')::int),2),
        'materialQuality',round(avg((metrics->>'materialQuality')::int),2)),
      'topHighlights',coalesce((select jsonb_agg(jsonb_build_object('label',tag,'count',uses) order by uses desc,tag) from tags),'[]'::jsonb)
    ) as summary from eligible
  )
  select jsonb_build_object(
    'reviews',coalesce((select jsonb_agg(sohan_private.review_json(r,viewer) order by v.priority desc,v.created_at desc,v.id desc)
      from visible v join public.reviews r on r.id=v.id),'[]'::jsonb),
    'matched',(select count(*) from matched),
    'summary',(select summary from stats),
    'services',coalesce((select jsonb_agg(distinct service_name order by service_name) from eligible),'[]'::jsonb),
    'next',case when (select count(*) from limited)>page_size then
      (select jsonb_build_object('rank',priority,'date',created_at,'id',id,'revision',revision_id)
       from visible order by priority,created_at,id limit 1) end
  ) into response;
  return response;
end $$;
revoke all on function public.review_page(jsonb,text) from public,anon,authenticated;
grant execute on function public.review_page(jsonb,text) to service_role;
commit;
