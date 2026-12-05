// Public website management: pages, news posts, legal texts and banners (draft → published, versions, scheduled publishing),
// site-wide settings (maintenance mode, menu, footer, colours), pictures and contact-form enquiries.
import { useState } from 'react';
import { can, explain, rpc, supabase, type Me } from '../api';
import { SUPABASE_URL } from '../config';
import { Confirm, Notice, Page, useLoad, when } from '../ui';
import { Waitlist } from './Waitlist';
import { Visitors } from './Visitors';
import { TeacherInterest } from './TeacherInterest';

type Item = { id: string; kind: string; slug: string; locale: string; title: string | null; version: number; published_at: string | null; publish_at: string | null; updated_at: string; changed: boolean; live: boolean; updated_by: string | null };
type Settings = { maintenance?: boolean; maintenance_message?: string; brand?: { color?: string; tagline?: string }; nav?: Link[]; footer?: Link[]; locales?: string[]; contact_email?: string; show_prices?: boolean };
type Link = { label: string; url: string };
type List = { settings: Settings; items: Item[]; new_enquiries: number | null };
type Block = { type: string; [k: string]: string };
type Draft = { title: string; description?: string; seo_title?: string; seo_image?: string; blocks: Block[] };
type Full = { id: string; kind: string; slug: string; locale: string; draft: Draft; published: Draft | null; publish_at: string | null; version: number;
  versions: { version: number; published_at: string; title: string | null; by: string | null }[] };
type Enquiry = { id: string; name: string; email: string; topic: string | null; message: string; status: string; created_at: string; locale: string | null };

const KINDS: Record<string, string> = { page: 'Page', post: 'News post', legal: 'Legal text', banner: 'Banner' };
// what each block is made of. "lines" fields hold one item per line, as  Title | Text
const BLOCKS: Record<string, { label: string; fields: [key: string, label: string, kind: 'text' | 'long' | 'lines' | 'url'][] }> = {
  hero: { label: 'Big heading', fields: [['title', 'Heading', 'text'], ['text', 'Text under it', 'long'], ['button', 'Button label', 'text'], ['url', 'Button link', 'url'], ['image', 'Picture address', 'url']] },
  text: { label: 'Text', fields: [['title', 'Heading (optional)', 'text'], ['text', 'Text', 'long']] },
  image: { label: 'Picture', fields: [['image', 'Picture address', 'url'], ['alt', 'What the picture shows (for screen readers)', 'text']] },
  features: { label: 'Feature list', fields: [['title', 'Heading', 'text'], ['items', 'One per line:  Title | Text', 'lines']] },
  plans: { label: 'Plans and prices (from the shared list)', fields: [['title', 'Heading', 'text']] },
  faq: { label: 'Questions and answers', fields: [['title', 'Heading', 'text'], ['items', 'One per line:  Question | Answer', 'lines']] },
  cta: { label: 'Call to action', fields: [['title', 'Heading', 'text'], ['button', 'Button label', 'text'], ['url', 'Button link', 'url']] },
};
const TABS = [['content', 'Content'], ['settings', 'Site settings'], ['media', 'Pictures'], ['enquiries', 'Enquiries'], ['waitlist', 'Waiting list'], ['teachers', 'Teacher interest'], ['visitors', 'Visitors']] as const;

export function Website({ me }: { me: Me }) {
  const [tab, setTab] = useState<string>('content');
  const [open, setOpen] = useState<string | 'new' | null>(null);
  const list = useLoad(() => rpc<List>('admin_site_list'), []);
  const n = list.data?.new_enquiries ?? 0;
  if (open) return <Editor me={me} id={open === 'new' ? null : open} locales={list.data?.settings.locales ?? ['en']} onClose={() => { setOpen(null); void list.reload(); }} />;
  return (
    <Page title="Website" about="Everything visitors read on the public website. Nothing goes live until someone with the publish permission presses Publish."
      actions={tab === 'content' && (can(me, 'website.edit') || can(me, 'website.translate')) ? <button className="btn primary" onClick={() => setOpen('new')}>New page or post</button> : undefined}>
      <div className="tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={'btn small' + (tab === k ? ' primary' : '')} onClick={() => setTab(k)}>{l}{k === 'enquiries' && n > 0 ? ` (${n})` : ''}</button>)}</div>
      <Notice kind="info">The public website (the <code>website/</code> folder) reads what is published here: banners, legal texts, the page called “faq”, extra blocks on pages named home, features, languages, community, plans, safety, teachers, about, contact, plus Site settings (maintenance mode, contact email, whether prices are shown). It is still a private preview.</Notice>
      {list.error && <Notice>{list.error}</Notice>}
      {list.data?.settings.maintenance && <Notice>Maintenance mode is ON: visitors would see the maintenance message instead of the website.</Notice>}
      {tab === 'content' && (
        <div className="tablewrap" aria-busy={list.loading}><table>
          <thead><tr><th>Title</th><th>Type</th><th>Address</th><th>Language</th><th>Status</th><th>Last change</th></tr></thead>
          <tbody>
            {list.data?.items.map((i) => (
              <tr key={i.id}><td><a href="#/website" onClick={(e) => { e.preventDefault(); setOpen(i.id); }}><b>{i.title ?? '(no title)'}</b></a></td><td>{KINDS[i.kind]}</td><td><code>/{i.slug}</code></td><td>{i.locale.toUpperCase()}</td>
                <td>{i.live ? <span className="pill ok">Live · v{i.version}</span> : <span className="pill grey">Draft</span>}{i.live && i.changed && <span className="pill">Unpublished changes</span>}
                  {i.publish_at && <span className="pill dark">Publishes {when(i.publish_at)}</span>}</td>
                <td className="small">{when(i.updated_at)}<div className="muted">{i.updated_by}</div></td></tr>))}
            {!list.loading && list.data?.items.length === 0 && <tr><td colSpan={6} className="empty">Nothing written yet. Start with a page called “home”.</td></tr>}
          </tbody></table></div>)}
      {tab === 'settings' && list.data && <SiteSettings me={me} start={list.data.settings} onSaved={() => list.reload()} />}
      {tab === 'media' && <Media me={me} />}
      {tab === 'enquiries' && <Enquiries me={me} onChange={() => list.reload()} />}
      {tab === 'waitlist' && <Waitlist me={me} />}
      {tab === 'teachers' && <TeacherInterest me={me} />}
      {tab === 'visitors' && <Visitors />}
    </Page>
  );
}

function Editor({ me, id, locales, onClose }: { me: Me; id: string | null; locales: string[]; onClose: () => void }) {
  const [rid, setRid] = useState(id);
  const { data, error, reload } = useLoad(async () => (rid ? rpc<Full>('admin_site_get', { p_id: rid }) : null), [rid]);
  const [meta, setMeta] = useState({ kind: 'page', slug: '', locale: 'en' });
  const [d, setD] = useState<Draft | null>(rid ? null : { title: '', description: '', blocks: [] });
  const [loadedV, setLoadedV] = useState<string | null>(null);
  const [at, setAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [ask, setAsk] = useState<null | 'publish' | 'unpublish' | number>(null);
  const [preview, setPreview] = useState(false);
  if (data && loadedV !== data.id + JSON.stringify(data.draft)) { setLoadedV(data.id + JSON.stringify(data.draft)); setD({ ...data.draft, blocks: data.draft.blocks ?? [] }); setAt(data.publish_at ? data.publish_at.slice(0, 16) : ''); setDirty(false); }
  const locale = data?.locale ?? meta.locale;
  const mayEdit = can(me, 'website.edit') || (can(me, 'website.translate') && locale !== 'en');
  const mayPublish = can(me, 'website.publish');
  const change = (x: Partial<Draft>) => { setD({ ...d!, ...x }); setDirty(true); };
  const setBlock = (i: number, b: Block) => change({ blocks: d!.blocks.map((o, j) => (j === i ? b : o)) });
  const move = (i: number, by: number) => { const b = [...d!.blocks]; const [x] = b.splice(i, 1); b.splice(i + by, 0, x); change({ blocks: b }); };

  async function save() {
    setBusy(true); setNote(null);
    try {
      const newId = await rpc<string>('admin_site_save', { p_id: rid, p_kind: data?.kind ?? meta.kind, p_slug: data?.slug ?? meta.slug, p_locale: locale, p_draft: d, p_publish_at: at ? new Date(at).toISOString() : null });
      setDirty(false); setNote({ kind: 'ok', text: at ? 'Draft saved. It will be published automatically at the time you chose.' : 'Draft saved. Visitors do not see it until it is published.' });
      if (!rid) setRid(newId); else await reload();
    } catch (e) { const m = explain(e); setNote({ kind: 'error', text: /title_required/.test(m) ? 'Give it a title first.' : /duplicate|unique/.test(m) ? 'That address is already used for this type and language.' : /check/.test(m) ? 'The address can only have small letters, numbers and dashes.' : m }); }
    setBusy(false);
  }
  async function publish(action: string, version?: number) {
    setBusy(true); setNote(null);
    try { await rpc('admin_site_publish', { p_id: rid, p_action: action, p_version: version ?? null });
      setNote({ kind: 'ok', text: action === 'publish' ? 'Published. This is now the live version.' : action === 'unpublish' ? 'Taken offline. The draft is kept.' : `Version ${version} is back as the draft. Publish it to make it live.` }); await reload(); }
    catch (e) { setNote({ kind: 'error', text: explain(e) }); }
    setBusy(false); setAsk(null);
  }
  if (error) return <Page title="Website"><Notice>{error}</Notice><button className="btn" onClick={onClose}>Back</button></Page>;
  if (!d) return <Page title="Website"><p className="muted">Loading…</p></Page>;
  return (
    <Page title={d.title || 'New page or post'} about={data ? `${KINDS[data.kind]} · /${data.slug} · ${data.locale.toUpperCase()}${data.published ? ' · live version ' + data.version : ' · not published yet'}` : 'Not saved yet'}
      actions={<><button className="btn small" onClick={() => (dirty && !window.confirm('Leave without saving your changes?') ? null : onClose())}>‹ All content</button>
        <button className="btn small" onClick={() => setPreview(!preview)}>{preview ? 'Back to editing' : 'Preview'}</button></>}>
      {note && <Notice kind={note.kind}>{note.text}</Notice>}
      {!mayEdit && <Notice kind="info">Your role can read this but not change it.</Notice>}
      {preview ? <Preview d={d} /> : (
        <fieldset disabled={!mayEdit || busy} className="plain">
          {!data && (
            <div className="card formgrid">
              <label>Type<select value={meta.kind} onChange={(e) => setMeta({ ...meta, kind: e.target.value })}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
              <label>Address (small letters and dashes)<input required value={meta.slug} onChange={(e) => setMeta({ ...meta, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} placeholder="home, about, pricing, privacy…" /></label>
              <label>Language<select value={meta.locale} onChange={(e) => setMeta({ ...meta, locale: e.target.value })}>{[...new Set(['en', ...locales, 'fr', 'es', 'pt', 'de', 'it', 'ja', 'ar'])].map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}</select></label>
            </div>)}
          <div className="card">
            <label>Title<input value={d.title} maxLength={120} onChange={(e) => change({ title: e.target.value })} /></label>
            <label>Short description (shown in Google and when the link is shared)<input value={d.description ?? ''} maxLength={200} onChange={(e) => change({ description: e.target.value })} /></label>
            <div className="formgrid">
              <label>Title for search engines (optional)<input value={d.seo_title ?? ''} maxLength={70} onChange={(e) => change({ seo_title: e.target.value })} /></label>
              <label>Sharing picture address (optional)<input value={d.seo_image ?? ''} onChange={(e) => change({ seo_image: e.target.value })} /></label>
            </div>
          </div>
          {d.blocks.map((b, i) => (
            <div className="card" key={i}>
              <div className="row between"><h2>{i + 1}. {BLOCKS[b.type]?.label ?? b.type}</h2>
                <div className="row"><button type="button" className="btn small" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                  <button type="button" className="btn small" disabled={i === d.blocks.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                  <button type="button" className="btn small danger" onClick={() => change({ blocks: d.blocks.filter((_, j) => j !== i) })}>Remove</button></div></div>
              {BLOCKS[b.type]?.fields.map(([k, label, kind]) => (
                <label key={k}>{label}{kind === 'long' || kind === 'lines'
                  ? <textarea className="prose" rows={kind === 'lines' ? 5 : 4} value={b[k] ?? ''} onChange={(e) => setBlock(i, { ...b, [k]: e.target.value })} />
                  : <input value={b[k] ?? ''} onChange={(e) => setBlock(i, { ...b, [k]: e.target.value })} />}</label>))}
            </div>))}
          <div className="card"><b>Add a section</b>
            <div className="row wrap" style={{ marginTop: 10 }}>{Object.entries(BLOCKS).map(([k, v]) => <button type="button" key={k} className="btn small" onClick={() => change({ blocks: [...d.blocks, { type: k }] })}>+ {v.label}</button>)}</div></div>
          <div className="card">
            {mayPublish && <label>Publish automatically at (optional, your local time)<input type="datetime-local" value={at} onChange={(e) => { setAt(e.target.value); setDirty(true); }} /></label>}
            <div className="row wrap">
              <button type="button" className="btn primary" onClick={save} disabled={!dirty || (!data && !meta.slug)}>{busy ? 'Saving…' : 'Save draft'}</button>
              {mayPublish && data && <button type="button" className="btn" disabled={dirty} title={dirty ? 'Save the draft first' : ''} onClick={() => setAsk('publish')}>Publish now</button>}
              {mayPublish && data?.published && <button type="button" className="btn danger" onClick={() => setAsk('unpublish')}>Take offline</button>}
            </div>
          </div>
        </fieldset>)}
      {data && data.versions.length > 0 && (
        <><h2>Version history</h2>
          <div className="tablewrap"><table><thead><tr><th>Version</th><th>Title</th><th>Published</th><th>By</th><th></th></tr></thead>
            <tbody>{data.versions.map((v) => <tr key={v.version}><td>v{v.version}{v.version === data.version && data.published ? ' (live)' : ''}</td><td>{v.title}</td><td>{when(v.published_at)}</td><td>{v.by ?? 'Scheduled'}</td>
              <td>{mayPublish && <button className="btn small" disabled={busy} onClick={() => setAsk(v.version)}>Restore as draft</button>}</td></tr>)}</tbody></table></div></>)}
      {ask === 'publish' && <Confirm title="Publish this version?" confirmLabel="Publish" busy={busy} onCancel={() => setAsk(null)} onConfirm={() => publish('publish')}><p>Visitors will see this version straight away. The previous version stays in the history and can be restored.</p></Confirm>}
      {ask === 'unpublish' && <Confirm title="Take this offline?" confirmLabel="Take offline" danger busy={busy} onCancel={() => setAsk(null)} onConfirm={() => publish('unpublish')}><p>Visitors will no longer see it. The draft and the history are kept.</p></Confirm>}
      {typeof ask === 'number' && <Confirm title={`Restore version ${ask}?`} confirmLabel="Restore as draft" busy={busy} onCancel={() => setAsk(null)} onConfirm={() => publish('restore', ask)}><p>It replaces the current draft. The live page does not change until you publish.</p></Confirm>}
    </Page>
  );
}

const pairs = (s?: string) => (s ?? '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x[0]);
const safeUrl = (u?: string) => (u && /^(https:\/\/|\/|#|mailto:)/.test(u) ? u : undefined);
function Preview({ d }: { d: Draft }) {
  const plans = useLoad(async () => (await supabase.from('plans').select('*').order('sort')).data ?? [], []);
  return (
    <div className="preview card">
      <p className="muted small">Preview of the content and its order. The public website will apply its own design.</p>
      {d.blocks.length === 0 && <p className="muted">No sections yet.</p>}
      {d.blocks.map((b, i) => (
        <section key={i}>
          {b.type === 'hero' ? <h1>{b.title}</h1> : b.title && <h2>{b.title}</h2>}
          {b.text && b.text.split('\n\n').map((p, j) => <p key={j}>{p}</p>)}
          {b.image && safeUrl(b.image) && <img src={b.image} alt={b.alt ?? ''} />}
          {(b.type === 'features' || b.type === 'faq') && <dl className="stack">{pairs(b.items).map(([t, x], j) => <div key={j}><dt>{t}</dt><dd>{x}</dd></div>)}</dl>}
          {b.type === 'plans' && <div className="cols">{plans.data?.map((p) => <div className="card" key={p.key}><b>{p.name}</b><div className="muted small">{p.tagline}</div><ul>{(p.benefits as string[]).map((x) => <li key={x}>{x}</li>)}</ul></div>)}</div>}
          {b.button && <a className="btn primary" href={safeUrl(b.url) ?? '#/website'} onClick={(e) => e.preventDefault()}>{b.button}</a>}
        </section>))}
    </div>
  );
}

function SiteSettings({ me, start, onSaved }: { me: Me; start: Settings; onSaved: () => unknown }) {
  const [s, setS] = useState<Settings>(start);
  const toText = (l?: Link[]) => (l ?? []).map((x) => `${x.label} | ${x.url}`).join('\n');
  const [nav, setNav] = useState(toText(start.nav)); const [footer, setFooter] = useState(toText(start.footer));
  const [busy, setBusy] = useState(false); const [ask, setAsk] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const may = can(me, 'website.publish');
  const links = (t: string) => pairs(t).map(([label, url]) => ({ label, url: url ?? '' }));
  async function save() {
    setBusy(true); setNote(null);
    try { await rpc('admin_site_settings_set', { p_data: { ...s, nav: links(nav), footer: links(footer) } }); setNote({ kind: 'ok', text: 'Saved and live. It is recorded in the audit log.' }); await onSaved(); }
    catch (e) { setNote({ kind: 'error', text: explain(e) }); }
    setBusy(false); setAsk(false);
  }
  return (
    <fieldset disabled={!may || busy} className="plain">
      {note && <Notice kind={note.kind}>{note.text}</Notice>}
      {!may && <Notice kind="info">Only roles with the publish permission can change site settings, because they go live at once.</Notice>}
      <div className="card">
        <h2>Maintenance mode</h2>
        <label className="check"><input type="checkbox" checked={!!s.maintenance} onChange={(e) => setS({ ...s, maintenance: e.target.checked })} /> Show the maintenance message instead of the website</label>
        <label>Message<input value={s.maintenance_message ?? ''} maxLength={200} onChange={(e) => setS({ ...s, maintenance_message: e.target.value })} /></label>
      </div>
      <div className="card">
        <h2>Prices</h2>
        <label className="check"><input type="checkbox" checked={!!s.show_prices} onChange={(e) => setS({ ...s, show_prices: e.target.checked })} /> Show membership prices on the website's Memberships page</label>
        <p className="muted small">The amounts are the reference prices in Plans, gifts &amp; coins. The website says they are a guide and that the App Store or Google Play shows the final price. Change an amount there, not here.</p>
      </div>
      <div className="card">
        <h2>Brand</h2>
        <div className="formgrid">
          <label>Main colour<input type="color" value={s.brand?.color ?? '#E0101F'} onChange={(e) => setS({ ...s, brand: { ...s.brand, color: e.target.value } })} /></label>
          <label>Tagline<input value={s.brand?.tagline ?? ''} maxLength={80} onChange={(e) => setS({ ...s, brand: { ...s.brand, tagline: e.target.value } })} /></label>
          <label>Contact email shown on the website<input type="email" value={s.contact_email ?? ''} onChange={(e) => setS({ ...s, contact_email: e.target.value })} /></label>
          <label>Languages (two-letter codes, comma separated)<input value={(s.locales ?? ['en']).join(', ')} onChange={(e) => setS({ ...s, locales: e.target.value.split(',').map((x) => x.trim().toLowerCase()).filter((x) => /^[a-z]{2}$/.test(x)) })} /></label>
        </div>
      </div>
      <div className="card">
        <h2>Menu and footer</h2>
        <div className="formgrid">
          <label>Top menu, one per line:  Label | /address<textarea className="prose" rows={5} value={nav} onChange={(e) => setNav(e.target.value)} placeholder={'Pricing | /pricing\nBlog | /blog'} /></label>
          <label>Footer links, one per line:  Label | /address<textarea className="prose" rows={5} value={footer} onChange={(e) => setFooter(e.target.value)} placeholder={'Privacy | /privacy\nTerms | /terms'} /></label>
        </div>
      </div>
      {may && <button type="button" className="btn primary" onClick={() => setAsk(true)}>Save site settings</button>}
      {ask && <Confirm title="Save site settings?" confirmLabel="Save and go live" danger={!!s.maintenance} busy={busy} onCancel={() => setAsk(false)} onConfirm={save}>
        <p>Site settings go live straight away{s.maintenance ? ', and maintenance mode will be ON: visitors will not see the website.' : '.'}</p></Confirm>}
    </fieldset>
  );
}

function Media({ me }: { me: Me }) {
  const { data, error, reload } = useLoad(async () => { const { data, error } = await supabase.storage.from('site').list('', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } }); if (error) throw error; return data.filter((f) => f.id); }, []);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false); const [del, setDel] = useState<string | null>(null);
  const may = can(me, 'website.edit');
  const url = (n: string) => `${SUPABASE_URL}/storage/v1/object/public/site/${encodeURIComponent(n)}`;
  async function upload(f: File | undefined) {
    if (!f) return; setBusy(true); setNote(null);
    const name = Date.now().toString(36) + '-' + f.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-60);
    const { error } = await supabase.storage.from('site').upload(name, f, { cacheControl: '31536000', contentType: f.type });
    setNote(error ? { kind: 'error', text: /size|large/i.test(error.message) ? 'That picture is larger than 5 MB.' : /mime/i.test(error.message) ? 'Only PNG, JPEG, WebP, GIF or SVG pictures.' : error.message } : { kind: 'ok', text: 'Picture added. Copy its address into a page.' });
    setBusy(false); void reload();
  }
  async function remove() { if (!del) return; setBusy(true); const { error } = await supabase.storage.from('site').remove([del]); setNote(error ? { kind: 'error', text: error.message } : { kind: 'ok', text: 'Picture removed.' }); setBusy(false); setDel(null); void reload(); }
  return (
    <>
      {error && <Notice>{error}</Notice>}{note && <Notice kind={note.kind}>{note.text}</Notice>}
      {may && <label className="btn">{busy ? 'Uploading…' : 'Add a picture (max 5 MB)'}<input type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>}
      <div className="media">
        {data?.map((f) => (
          <figure key={f.name}><img src={url(f.name)} alt="" loading="lazy" /><figcaption className="small">{f.name}
            <div className="row"><button className="btn small" onClick={() => { void navigator.clipboard.writeText(url(f.name)); setNote({ kind: 'ok', text: 'Address copied.' }); }}>Copy address</button>
              {may && <button className="btn small danger" onClick={() => setDel(f.name)}>Remove</button>}</div></figcaption></figure>))}
      </div>
      {data?.length === 0 && <p className="empty">No pictures yet.</p>}
      {del && <Confirm title="Remove this picture?" confirmLabel="Remove" danger busy={busy} onCancel={() => setDel(null)} onConfirm={remove}><p>Pages that use it will show an empty space. This cannot be undone.</p></Confirm>}
    </>
  );
}

function Enquiries({ me, onChange }: { me: Me; onChange: () => unknown }) {
  const [status, setStatus] = useState('new');
  const { data, error, loading, reload } = useLoad(() => rpc<Enquiry[]>('admin_enquiries', { p_status: status }), [status]);
  const may = can(me, 'support.act') || can(me, 'website.edit');
  const [note, setNote] = useState('');
  async function set(id: string, s: string) { setNote(''); try { await rpc('admin_enquiry_set', { p_id: id, p_status: s }); } catch (e) { setNote(explain(e)); } void reload(); void onChange(); }
  return (
    <>
      <div className="row"><select aria-label="Show" value={status} onChange={(e) => setStatus(e.target.value)}><option value="new">New</option><option value="answered">Answered</option><option value="closed">Closed</option></select></div>
      {error && <Notice>{error}</Notice>}{note && <Notice>{note}</Notice>}
      <div className="tablewrap" aria-busy={loading}><table>
        <thead><tr><th>From</th><th>Message</th><th>When</th><th></th></tr></thead>
        <tbody>
          {data?.map((e) => <tr key={e.id}><td><b>{e.name}</b><div className="small"><a href={'mailto:' + e.email}>{e.email}</a></div></td><td className="break">{e.topic && <b>{e.topic}: </b>}{e.message}</td><td>{when(e.created_at)}</td>
            <td>{may && status === 'new' && <div className="row"><button className="btn small primary" onClick={() => set(e.id, 'answered')}>Mark answered</button><button className="btn small" onClick={() => set(e.id, 'closed')}>Close</button></div>}</td></tr>)}
          {!loading && data?.length === 0 && <tr><td colSpan={4} className="empty">Nothing here.</td></tr>}
        </tbody></table></div>
      <p className="muted small">Messages sent through the website's contact form. Reply from your own email; then mark it answered.</p>
    </>
  );
}
