-- Run once in Neon's SQL editor. Safe to run again.
create table if not exists topics (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 4 and 80),
  why text not null check (char_length(why) between 10 and 300),
  role text not null check (role in ('Industry', 'Alumni', 'Parent', 'Student', 'Faculty')),
  person text not null,
  state text not null default 'pending' check (state in ('pending', 'posted', 'declined')),
  label text not null default 'New' check (label in ('New', 'Under review', 'Already taught', 'Added to the course')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists topics_state on topics (state);
create index if not exists topics_person on topics (person, created_at);

create table if not exists votes (
  topic_id bigint not null references topics (id) on delete cascade,
  person text not null,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (topic_id, person)
);

-- One row per emailed sign-in link. Only scrambled values are stored.
create table if not exists sign_ins (
  token_hash text primary key,
  person text not null,
  admin boolean not null default false,
  ip_hash text not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists sign_ins_created on sign_ins (created_at);
