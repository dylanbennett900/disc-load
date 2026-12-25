-- Everyone new who downloads the free guide goes into the Hub's Leads tab.
-- guide_leads = the form on /guide, ebook_subscribers = the form on the homepage.
alter table public.coach_leads add column if not exists email text;
create unique index if not exists coach_leads_email_idx on public.coach_leads (lower(email)) where email is not null;

create or replace function public.guide_download_to_lead() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  addr text := lower(btrim(new.email));
  seen boolean;
begin
  -- Already had the guide: not a new download
  if tg_table_name = 'guide_leads' then
    seen := exists (select 1 from public.ebook_subscribers e where lower(e.email) = addr)
      or exists (select 1 from public.guide_leads g where lower(btrim(g.email)) = addr and g.id <> new.id); -- same address, different capitals
  else
    seen := exists (select 1 from public.guide_leads g where lower(g.email) = addr);
  end if;
  if not seen then
    insert into public.coach_leads (name, email, source)
    values (left(coalesce(nullif(btrim(to_jsonb(new)->>'name'), ''), split_part(addr, '@', 1)), 80), addr,
            case when tg_table_name = 'guide_leads' then 'guide-download' else 'homepage-download' end)
    on conflict do nothing;
  end if;
  return null;
exception when others then
  raise warning 'guide download not copied to leads: %', sqlerrm; -- never block the download itself
  return null;
end $$;
revoke execute on function public.guide_download_to_lead() from public, anon, authenticated;

drop trigger if exists guide_leads_to_hub on public.guide_leads;
create trigger guide_leads_to_hub after insert on public.guide_leads for each row execute function public.guide_download_to_lead();
drop trigger if exists ebook_subscribers_to_hub on public.ebook_subscribers;
create trigger ebook_subscribers_to_hub after insert on public.ebook_subscribers for each row execute function public.guide_download_to_lead();
