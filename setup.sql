create table if not exists public.admins (
    user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create table if not exists public.site_content (
    id         text primary key default 'main' check (id ~ '^[a-z0-9-]{1,50}$'),
    content    jsonb not null check (jsonb_typeof(content) = 'object' and pg_column_size(content) < 500000),
    updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;

drop policy if exists "Lecture publique du contenu" on public.site_content;
create policy "Lecture publique du contenu" on public.site_content
    for select to anon, authenticated using (true);

drop policy if exists "Création réservée à l'admin" on public.site_content;
create policy "Création réservée à l'admin" on public.site_content
    for insert to authenticated with check ((select public.is_admin()));

drop policy if exists "Modification réservée à l'admin" on public.site_content;
create policy "Modification réservée à l'admin" on public.site_content
    for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Suppression réservée à l'admin" on public.site_content;
create policy "Suppression réservée à l'admin" on public.site_content
    for delete to authenticated using ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 10485760, null)
on conflict (id) do update
    set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admin lit les images du site" on storage.objects;
create policy "Admin lit les images du site" on storage.objects
    for select to authenticated using (bucket_id = 'site-images' and (select public.is_admin()));

drop policy if exists "Admin ajoute des images du site" on storage.objects;
create policy "Admin ajoute des images du site" on storage.objects
    for insert to authenticated with check (bucket_id = 'site-images' and (select public.is_admin()));

drop policy if exists "Admin remplace des images du site" on storage.objects;
create policy "Admin remplace des images du site" on storage.objects
    for update to authenticated using (bucket_id = 'site-images' and (select public.is_admin()));

drop policy if exists "Admin supprime des images du site" on storage.objects;
create policy "Admin supprime des images du site" on storage.objects
    for delete to authenticated using (bucket_id = 'site-images' and (select public.is_admin()));
