-- Catégories de l'encyclopédie : sections du sommaire de gauche, créées et modifiées par le MJ.
create table if not exists public.enc_sections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.enc_pages add column if not exists section_id uuid references public.enc_sections(id) on delete set null;

alter table public.enc_sections enable row level security;
drop policy if exists "lecture membres" on public.enc_sections;
create policy "lecture membres" on public.enc_sections for select to authenticated using (public.is_member());
drop policy if exists "ecriture mj" on public.enc_sections;
create policy "ecriture mj" on public.enc_sections for all to authenticated using (public.is_mj()) with check (public.is_mj());

grant select, insert, update, delete on public.enc_sections to authenticated, service_role;

-- Les pages existantes vont dans une première catégorie « Pages » (le sommaire ne change pas d'aspect).
do $$
declare sid uuid;
begin
  if not exists (select 1 from public.enc_sections) then
    insert into public.enc_sections (title, sort) values ('Pages', 0) returning id into sid;
    update public.enc_pages set section_id = sid where section_id is null;
  end if;
end $$;
