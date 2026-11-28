-- 0021 · Editor blocks: toggle, code, table, synced (mirror of another block).
alter table page_blocks drop constraint if exists page_blocks_type_check;
alter table page_blocks add constraint page_blocks_type_check check (type in ('text','h1','h2','h3','bullet','numbered','todo','quote','callout','divider','image','file','link','task','page','embed','drawing','button','view','toggle','code','table','synced'));
