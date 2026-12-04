// Sign-in gate + the frame around every page. Nothing behind the gate is shown (or even requested) unless the server says
// this person is active staff; each page then only appears if their role has its permission.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { can, explain, rpc, supabase, type Me } from './api';
import { ENV_NAME, IDLE_MINUTES } from './config';
import { Logo, Notice } from './ui';
import { Icon } from './icons';
import { Overview } from './pages/Overview';
import { Users } from './pages/Users';
import { UserDetail } from './pages/UserDetail';
import { Money } from './pages/Money';
import { Catalogue } from './pages/Catalogue';
import { Reports } from './pages/Reports';
import { Website } from './pages/Website';
import { Analytics } from './pages/Analytics';
import { Emails } from './pages/Emails';
import { Settings } from './pages/Settings';
import { Team } from './pages/Team';
import { Audit } from './pages/Audit';
import { CodePrompt, Security, TwoStepGate, type TwoStep } from './pages/Security';

type Gate = { state: 'loading' } | { state: 'signedOut'; note?: string } | { state: 'denied'; email: string } | { state: 'in'; me: Me; two: TwoStep } | { state: 'second'; two: TwoStep };

const PAGES = [
  { path: '', label: 'Overview', group: '', icon: 'home', perm: null, el: (me: Me) => <Overview me={me} /> },
  { path: 'users', label: 'Users', group: 'People', icon: 'users', perm: 'users.read', el: () => <Users /> },
  { path: 'reports', label: 'Reports', group: 'People', icon: 'flag', perm: 'moderation.read', el: (me: Me) => <Reports me={me} /> },
  { path: 'emails', label: 'Emails', group: 'People', icon: 'mail', perm: 'users.read', el: (me: Me) => <Emails me={me} /> },
  { path: 'money', label: 'Money', group: 'Money', icon: 'wallet', perm: 'money.read', el: (me: Me) => <Money me={me} /> },
  { path: 'catalogue', label: 'Plans, gifts & coins', group: 'Money', icon: 'gift', perm: 'config.read', el: (me: Me) => <Catalogue me={me} /> },
  { path: 'analytics', label: 'Analytics', group: 'Growth', icon: 'chart', perm: 'analytics.read', el: () => <Analytics /> },
  { path: 'website', label: 'Website', group: 'Growth', icon: 'globe', perm: 'website.read', el: (me: Me) => <Website me={me} /> },
  { path: 'settings', label: 'App settings', group: 'System', icon: 'sliders', perm: 'config.read', el: (me: Me) => <Settings me={me} /> },
  { path: 'team', label: 'Team & roles', group: 'System', icon: 'shield', perm: 'staff.manage', el: () => <Team /> },
  { path: 'audit', label: 'Audit log', group: 'System', icon: 'list', perm: 'audit.read', el: () => <Audit /> },
] as const;

// Look: light, dark or the computer's own setting. Only a display preference, kept in this browser.
type Theme = 'light' | 'dark' | 'system';
function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => { const t = localStorage.getItem('ta_admin_theme'); return t === 'light' || t === 'dark' ? t : 'system'; });
  useEffect(() => {
    if (theme === 'system') { delete document.documentElement.dataset.theme; localStorage.removeItem('ta_admin_theme'); }
    else { document.documentElement.dataset.theme = theme; localStorage.setItem('ta_admin_theme', theme); }
  }, [theme]);
  return [theme, setTheme] as const;
}

function useHashPath() {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [path, setPath] = useState(read);
  useEffect(() => { const f = () => setPath(read()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return path;
}

export function App() {
  const [gate, setGate] = useState<Gate>({ state: 'loading' });
  const path = useHashPath();
  const [theme, setTheme] = useTheme();
  const [mini, setMiniState] = useState(() => localStorage.getItem('ta_admin_side') === 'mini');
  const setMini = (v: boolean) => { setMiniState(v); localStorage.setItem('ta_admin_side', v ? 'mini' : 'full'); };
  const [open, setOpen] = useState(false);

  const check = useCallback(async (justSignedIn = false) => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setGate({ state: 'signedOut' });
    try {
      const me = await rpc<Me | null>('admin_me');
      if (!me) return setGate({ state: 'denied', email: data.session.user.email ?? '' });
      const two = (await rpc<TwoStep | null>('admin_two_step')) ?? { enrolled: false, required: false, passed: false };
      if (two.required && !two.passed) return setGate({ state: 'second', two });
      if (justSignedIn) void rpc('admin_signed_in').catch(() => {});
      setGate({ state: 'in', me, two });
    } catch (e) {
      setGate({ state: 'signedOut', note: explain(e) });
    }
  }, []);
  useEffect(() => { void check(); }, [check]);

  const signOut = useCallback(async (note?: string) => {
    await supabase.auth.signOut().catch(() => {});
    setGate({ state: 'signedOut', note });
  }, []);

  // signed out automatically after a while without activity
  const last = useRef(Date.now());
  useEffect(() => {
    if (gate.state !== 'in') return;
    last.current = Date.now();
    const touch = () => { last.current = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'scroll'] as const;
    evs.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const t = window.setInterval(() => {
      if (Date.now() - last.current > IDLE_MINUTES * 60_000) void signOut(`You were signed out after ${IDLE_MINUTES} minutes without activity.`);
    }, 15_000);
    return () => { evs.forEach((e) => window.removeEventListener(e, touch)); window.clearInterval(t); };
  }, [gate.state, signOut]);

  if (gate.state === 'loading') return <div className="center"><p className="muted">Loading…</p></div>;
  if (gate.state === 'signedOut') return <SignIn note={gate.note} onDone={() => check(true)} />;
  if (gate.state === 'second') return <TwoStepGate state={gate.two} onDone={() => check(true)} onSignOut={() => signOut()} />;
  if (gate.state === 'denied') {
    return (
      <div className="center"><div className="card narrow">
        <Logo />
        <h1>Not authorised</h1>
        <p><b>{gate.email}</b> is not on the TalkAmigo team list. If you should have access, ask an owner to add this exact email address.</p>
        <button className="btn primary" onClick={() => signOut()}>Sign out</button>
      </div></div>
    );
  }

  const me = gate.me;
  const pages = PAGES.filter((p) => !p.perm || can(me, p.perm));
  const userId = /^users\/([0-9a-f-]{36})$/i.exec(path)?.[1];
  const page = pages.find((p) => p.path === (userId ? 'users' : path));
  const title = path === 'security' ? 'My security' : page?.label ?? 'Not found';
  const initial = (me.display_name ?? me.email).trim().charAt(0).toUpperCase();
  return (
    <div className={'shell' + (mini ? ' mini' : '') + (open ? ' open' : '')}>
      <aside className="side">
        <div className="sidehead"><Logo /><span className="mark" translate="no" aria-hidden>TA</span></div>
        {ENV_NAME !== 'production' && <span className="env" title="Which backend this site is connected to">{ENV_NAME} data</span>}
        <nav aria-label="Sections" onClick={() => setOpen(false)}>
          {pages.map((p, i) => [
            p.group && p.group !== pages[i - 1]?.group ? <div className="navgroup" key={'g' + p.group}>{p.group}</div> : null,
            <a key={p.path} href={'#/' + p.path} title={p.label} className={p === page ? 'on' : ''} aria-current={p === page ? 'page' : undefined}><Icon name={p.icon} /><span>{p.label}</span></a>,
          ])}
          {pages[pages.length - 1]?.group !== 'System' && <div className="navgroup">System</div>}
          <a href="#/security" title="My security" className={path === 'security' ? 'on' : ''}><Icon name="lock" /><span>My security</span></a>
        </nav>
        <div className="who" title={me.email}>
          <span className="avatar" aria-hidden>{initial}</span>
          <div><b>{me.display_name ?? me.email}</b><span className="muted">{me.role_label}</span></div>
        </div>
      </aside>
      <button className="scrim" aria-label="Close menu" onClick={() => setOpen(false)} />
      <div className="body">
        <header className="top">
          <button className="btn icon menu-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Icon name="menu" /></button>
          <button className="btn icon fold-btn" aria-label={mini ? 'Widen the menu' : 'Narrow the menu'} aria-pressed={mini} onClick={() => setMini(!mini)}><Icon name="side" /></button>
          <div className="crumb"><span className="muted hide-s">TalkAmigo Admin / </span>{title}</div>
          <div className="seg" role="group" aria-label="Look">
            {(['light', 'dark', 'system'] as const).map((t) => <button key={t} aria-pressed={theme === t} aria-label={t === 'system' ? 'Match this computer' : t === 'light' ? 'Light' : 'Dark'} title={t === 'system' ? 'Match this computer' : t === 'light' ? 'Light' : 'Dark'} onClick={() => setTheme(t)}><Icon name={t === 'light' ? 'sun' : t === 'dark' ? 'moon' : 'screen'} size={16} /></button>)}
          </div>
          <button className="btn small" onClick={() => signOut()}><Icon name="out" size={15} />Sign out</button>
        </header>
        <main>{path === 'security' ? <Security state={gate.two} onChange={() => check()} /> : page && userId ? <UserDetail me={me} id={userId} key={userId} /> : page ? page.el(me) : <section className="page"><h1>Page not found</h1><p><a href="#/">Back to the overview</a></p></section>}</main>
      </div>
      <CodePrompt />
    </div>
  );
}

function SignIn({ note, onDone }: { note?: string; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return setError(/rate|seconds/i.test(error.message) ? 'Please wait a minute before asking for another code.' : explain(error));
    setStep('code');
  }
  async function verify(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) return setError('That code is wrong or has expired. Check it, or ask for a new one.');
    onDone();
  }

  return (
    <div className="center"><div className="card narrow">
      <Logo />
      <h1>Team sign-in</h1>
      {note && <Notice kind="info">{note}</Notice>}
      {step === 'email' ? (
        <form onSubmit={send}>
          <label htmlFor="email">Your work email</label>
          <input id="email" type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          <button className="btn primary wide" disabled={busy || !email.includes('@')}>{busy ? 'Sending…' : 'Email me a sign-in code'}</button>
          <p className="muted small">Private area for the TalkAmigo team. We email a 6-digit code; there is no password.</p>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p>We sent a 6-digit code to <b>{email.trim().toLowerCase()}</b>. It works for 10 minutes. Not there? Check your spam folder.</p>
          <label htmlFor="code">6-digit code</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className="code" />
          <button className="btn primary wide" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Sign in'}</button>
          <button type="button" className="link" onClick={() => { setStep('email'); setCode(''); setError(''); }}>Use a different email</button>
          <p className="muted small">Never share this code. TalkAmigo staff will never ask you for it.</p>
        </form>
      )}
      {error && <Notice>{error}</Notice>}
    </div></div>
  );
}
