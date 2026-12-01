-- Cole no SQL Editor do Supabase e execute.

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income','expense')),
  created_at timestamptz default now()
);

create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  initial_balance numeric(12,2) not null default 0,
  created_at timestamptz default now()
);

create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid references accounts(id) on delete set null,
  category_id uuid references categories(id) on delete set null,
  group_id uuid,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  type text not null check (type in ('income','expense')),
  due_date date not null,
  paid boolean not null default false,
  paid_at date,
  created_at timestamptz default now()
);

create index if not exists transactions_user_due on transactions (user_id, due_date);

-- Segurança: cada usuário só enxerga os próprios dados
alter table categories   enable row level security;
alter table accounts     enable row level security;
alter table transactions enable row level security;

create policy "own categories"   on categories   for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own accounts"     on accounts     for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own transactions" on transactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Categorias e conta padrão para todo usuário novo
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into categories (user_id, name, type) values
    (new.id,'Salário','income'),(new.id,'Outras receitas','income'),
    (new.id,'Moradia','expense'),(new.id,'Alimentação','expense'),
    (new.id,'Transporte','expense'),(new.id,'Saúde','expense'),
    (new.id,'Lazer','expense'),(new.id,'Cartão de crédito','expense');
  insert into accounts (user_id, name) values (new.id,'Conta principal');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();
