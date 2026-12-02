// Sign-in gate + the frame around every page. Nothing behind the gate is shown (or even requested) unless the server says
// this person is active staff; each page then only appears if their role has its permission.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { can, explain, rpc, supabase, type Me } from './api';
import { ENV_NAME, IDLE_MINUTES } from './config';
import { Logo, Notice } from './ui';
import { Overview } from './pages/Overview';
import { Users } from './pages/Users';
import { UserDetail } from './pages/UserDetail';
import { Money } from './pages/Money';
import { Catalogue } from './pages/Catalogue';
import { Reports } from './pages/Reports';
import { Website } from './pages/Website';
import { Analytics } from './pages/Analytics';
import { Settings } from './pages/Settings';
import { Team } from './pages/Team';
import { Audit } from './pages/Audit';
import { CodePrompt, Security, TwoStepGate, type TwoStep } from './pages/Security';

type Gate = { state: 'loading' } | { state: 'signedOut'; note?: string } | { state: 'denied'; email: string } | { state: 'in'; me: Me; two: TwoStep } | { state: 'second'; two: TwoStep };

const PAGES = [
  { path: '', label: 'Overview', perm: null, el: (me: Me) => <Overview me={me} /> },
  { path: 'users', label: 'Users', perm: 'users.read', el: () => <Users /> },
  { path: 'money', label: 'Money', perm: 'money.read', el: (me: Me) => <Money me={me} /> },
  { path: 'analytics', label: 'Analytics', perm: 'analytics.read', el: () => <Analytics /> },
  { path: 'reports', label: 'Reports', perm: 'moderation.read', el: (me: Me) => <Reports me={me} /> },
  { path: 'catalogue', label: 'Plans, gifts & coins', perm: 'config.read', el: (me: Me) => <Catalogue me={me} /> },
  { path: 'website', label: 'Website', perm: 'website.read', el: (me: Me) => <Website me={me} /> },
  { path: 'settings', label: 'App settings', perm: 'config.read', el: (me: Me) => <Settings me={me} /> },
  { path: 'team', label: 'Team & roles', perm: 'staff.manage', el: () => <Team /> },
  { path: 'audit', label: 'Audit log', perm: 'audit.read', el: () => <Audit /> },
] as const;

function useHashPath() {
  const read = () => window.location.hash.replace(/^#\/?/, '');
  const [path, setPath] = useState(read);
  useEffect(() => { const f = () => setPath(read()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return path;
}

export function App() {
  const [gate, setGate] = useState<Gate>({ state: 'loading' });
  const path = useHashPath();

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
  return (
    <div className="shell">
      <aside className="side">
        <Logo />
        {ENV_NAME !== 'production' && <span className="env" title="Which backend this site is connected to">{ENV_NAME} data</span>}
        <nav aria-label="Sections">
          {pages.map((p) => <a key={p.path} href={'#/' + p.path} className={p === page ? 'on' : ''} aria-current={p === page ? 'page' : undefined}>{p.label}</a>)}
          <a href="#/security" className={path === 'security' ? 'on' : ''}>My security</a>
        </nav>
        <div className="who">
          <b>{me.display_name ?? me.email}</b>
          {me.display_name && <span className="muted">{me.email}</span>}
          <span className="pill">{me.role_label}</span>
          <button className="btn small" onClick={() => signOut()}>Sign out</button>
        </div>
      </aside>
      <main>{path === 'security' ? <Security state={gate.two} onChange={() => check()} /> : page && userId ? <UserDetail me={me} id={userId} key={userId} /> : page ? page.el(me) : <section className="page"><h1>Page not found</h1><p><a href="#/">Back to the overview</a></p></section>}</main>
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
