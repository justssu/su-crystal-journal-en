// Kayıt işlemleri: kopya oluştur, taşı, bağlantıyı kopyala. Sayfa ağacı, proje, fırsat, fikir, görev, kişi için ortak.
import type { QueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { applyProject, capturePage, captureProject, insertPageTree } from './templates';
import type { Page, Project } from './types';

export type RecordKind = 'page' | 'project' | 'opportunity' | 'idea' | 'task' | 'contact' | 'artwork' | 'event';
type PageRow = Pick<Page, 'id' | 'title' | 'icon' | 'parent_id' | 'project_id' | 'position'> & { cover_file_id?: string | null; journal_day?: string | null };

const QUERY_KEYS = ['pages', 'projects', 'progress', 'opps', 'ideas', 'tasks', 'cal', 'year', 'contacts', 'artworks', 'blocks', 'links'];
export const refreshAll = (qc: QueryClient) => QUERY_KEYS.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

/** Uygulama içi adresi tam bağlantıya çevirir (GitHub Pages alt yolu dahil) ve panoya kopyalar. */
export function fullUrl(href: string) { return `${location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}${href.startsWith('/') ? href : `/${href}`}`; }
export async function copyLink(href: string): Promise<void> {
  const url = fullUrl(href);
  try { await navigator.clipboard.writeText(url); }
  catch { // eski tarayıcı / izin yok: geçici alan ile
    const ta = document.createElement('textarea'); ta.value = url; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove();
    if (!ok) throw new Error('Couldn’t copy the link. Your browser blocked clipboard access.');
  }
}

const copyTitle = (t: string) => `${t || 'Untitled'} (copy)`.slice(0, 200);

/** Sayfayı (alt sayfalarıyla) aynı yerin hemen sonuna kopyalar. Yeni sayfanın id'sini döndürür. */
export async function duplicatePage(id: string, all: PageRow[]): Promise<string> {
  const src = all.find((x) => x.id === id); if (!src) throw new Error('Page not found.');
  const snap = await capturePage(id, all);
  const siblings = all.filter((x) => x.parent_id === src.parent_id && x.project_id === src.project_id);
  const last = Math.max(0, ...siblings.map((x) => x.position ?? 0));
  return insertPageTree(snap, { project_id: src.project_id, parent_id: src.parent_id, title: copyTitle(src.title), position: last + 1 });
}

/** Projeyi sayfaları ve açık görevleriyle kopyalar (tarihler ve ilerleme kopyalanmaz). */
export async function duplicateProject(proj: Project, all: PageRow[]): Promise<Project> {
  const snap = await captureProject(proj, all);
  const { project } = await applyProject({ ...snap, color: proj.color }, copyTitle(proj.title));
  const patch: Record<string, unknown> = {};
  if (proj.start_date) patch.start_date = proj.start_date;
  if (proj.target_date) patch.target_date = proj.target_date;
  if (Object.keys(patch).length) await supabase.from('projects').update(patch).eq('id', project.id);
  return project;
}

/** Fırsatı tarihleriyle birlikte kopyalar (görevler kopyalanmaz). */
export async function duplicateOpportunity(id: string): Promise<string> {
  const { data: o, error } = await supabase.from('opportunities').select('*').eq('id', id).single();
  if (error) throw error;
  const rest = { ...(o as Record<string, unknown>) };
  for (const k of ['id', 'created_at', 'updated_at', 'deleted_at', 'owner_id', 'fts', 'position']) delete rest[k];
  const { data: n, error: e2 } = await supabase.from('opportunities').insert({ ...rest, title: copyTitle(String(o.title)), status: 'to_review' }).select('id').single();
  if (e2) throw e2;
  const { data: dates } = await supabase.from('opportunity_dates').select('kind,day,time_text,certainty,evidence').eq('opportunity_id', id);
  if (dates?.length) { const { error: e3 } = await supabase.from('opportunity_dates').insert(dates.map((d) => ({ ...d, opportunity_id: n.id }))); if (e3) throw e3; }
  return n.id as string;
}

/** Tek satırlık kayıtlar (fikir, görev, kişi, eser): sütunları kopyalar, kimlik/zaman/arama alanlarını atar. */
export async function duplicateRow(table: 'ideas' | 'tasks' | 'contacts' | 'artworks' | 'events', id: string): Promise<string> {
  const { data: o, error } = await supabase.from(table).select('*').eq('id', id).single();
  if (error) throw error;
  const row = { ...(o as Record<string, unknown>) };
  for (const k of ['id', 'created_at', 'updated_at', 'deleted_at', 'owner_id', 'fts', 'position', 'completed_at', 'recurrence_parent', 'converted_project_id']) delete row[k];
  const nameKey = table === 'contacts' ? 'name' : 'title';
  row[nameKey] = copyTitle(String(o[nameKey]));
  if (table === 'ideas') row.status = 'new';
  if (table === 'tasks') { row.status = 'todo'; row.postpone_count = 0; }
  const { data: n, error: e2 } = await supabase.from(table).insert(row).select('id').single();
  if (e2) throw e2;
  return n.id as string;
}

/** Sayfaları taşı: "p:<id>" başka sayfanın altına, "proj:<id>" projeye (en üst), "free" proje dışına, "top" aynı kapsamda en üste. */
export async function movePages(ids: string[], target: string, all: PageRow[]): Promise<void> {
  if (!ids.length) return;
  const parent = target.startsWith('p:') ? target.slice(2) : null;
  if (parent) {
    // kendi altına / kendi alt sayfasının altına taşıma yok
    const sub = new Set(ids);
    let grew = true; while (grew) { grew = false; for (const p of all) if (p.parent_id && sub.has(p.parent_id) && !sub.has(p.id)) { sub.add(p.id); grew = true; } }
    if (sub.has(parent)) throw new Error('A page can’t be moved under itself or its own subpages.');
  }
  const patch: Record<string, unknown> = { parent_id: parent };
  if (target.startsWith('proj:')) patch.project_id = target.slice(5);
  if (target === 'free') patch.project_id = null;
  if (parent) patch.project_id = all.find((p) => p.id === parent)?.project_id ?? null;
  const last = Math.max(0, ...all.filter((p) => p.parent_id === parent && (!('project_id' in patch) || p.project_id === patch.project_id)).map((p) => p.position ?? 0));
  for (let i = 0; i < ids.length; i++) {
    const { error } = await supabase.from('pages').update({ ...patch, position: last + 1 + i }).eq('id', ids[i]);
    if (error) throw error;
  }
  if ('project_id' in patch) { // alt sayfalar aynı projeye gider
    const all2 = new Set(ids); let grew = true;
    while (grew) { grew = false; for (const p of all) if (p.parent_id && all2.has(p.parent_id) && !all2.has(p.id)) { all2.add(p.id); grew = true; } }
    const kids = [...all2].filter((x) => !ids.includes(x));
    if (kids.length) { const { error } = await supabase.from('pages').update({ project_id: patch.project_id }).in('id', kids); if (error) throw error; }
  }
}

/** Görev / fikir bir projeye taşınır (null = projesiz). */
export async function moveToProject(table: 'tasks' | 'ideas', id: string, projectId: string | null) {
  const { error } = await supabase.from(table).update({ project_id: projectId }).eq('id', id);
  if (error) throw error;
}
