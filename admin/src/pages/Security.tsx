// Two-step sign-in: a 6-digit code from an authenticator app, asked after the email code.
import { useEffect, useState, type FormEvent } from 'react';
import { onCodeNeeded, supabase } from '../api';
import { Confirm, Logo, Notice, Page } from '../ui';

export type TwoStep = { enrolled: boolean; required: boolean; passed: boolean };
const clean = (s: string) => s.replace(/\D/g, '').slice(0, 6);
// The code is checked in two quick requests. If the network address changes between them (mobile networks, some office networks)
// the server refuses for safety, so try again a few times before saying anything.
async function verify(factorId: string, code: string) {
  let last: { message: string; code?: string } | null = null;
  for (let i = 0; i < 4; i++) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    if (!error) return '';
    last = error;
    if (!/ip_address_mismatch|IP addresses mismatch/i.test((error.code ?? '') + error.message)) break;
  }
  return /ip_address_mismatch|IP addresses mismatch/i.test((last?.code ?? '') + (last?.message ?? '')) ? 'Your internet connection changed while checking the code. Please try again.' : WRONG;
}
const WRONG = 'That code is not right. Codes change every 30 seconds: type the one showing now.';

// After the email code, when this person has two-step sign-in: ask for the app code. If it is compulsory and not set up yet: set it up.
export function TwoStepGate({ state, onDone, onSignOut }: { state: TwoStep; onDone: () => void; onSignOut: () => void }) {
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  if (!state.enrolled) return <div className="center"><div className="card narrow"><Logo /><h1>Set up two-step sign-in</h1>
    <p>TalkAmigo requires a second step for everyone on the team.</p><Enrol onDone={onDone} /><button className="btn small" onClick={onSignOut}>Sign out</button></div></div>;
  async function check(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const { data } = await supabase.auth.mfa.listFactors();
    const f = data?.totp?.[0];
    if (!f) { setBusy(false); return setError('No authenticator app is set up. Ask an owner to reset your two-step sign-in.'); }
    const problem = await verify(f.id, code);
    setBusy(false);
    if (problem) return setError(problem);
    onDone();
  }
  return (
    <div className="center"><div className="card narrow"><Logo /><h1>Second step</h1>
      <form onSubmit={check}>
        <label htmlFor="app">6-digit code from your authenticator app</label>
        <input id="app" className="code" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(clean(e.target.value))} />
        <button className="btn primary wide" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Continue'}</button>
        {error && <Notice>{error}</Notice>}
        <p className="muted small">Lost your phone? Ask an owner to reset your two-step sign-in in Team & roles.</p>
      </form>
      <button className="btn small" onClick={onSignOut}>Sign out</button>
    </div></div>
  );
}

function Enrol({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState<{ id: string; qr: string; secret: string; uri: string } | null>(null); const [copied, setCopied] = useState(false);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    let gone = false;
    (async () => {
      const list = await supabase.auth.mfa.listFactors();   // remove set-ups that were started and never finished
      for (const x of list.data?.all ?? []) if (x.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: x.id });
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'TalkAmigo Admin', friendlyName: 'app-' + Date.now().toString(36) });
      if (gone) return;
      if (error || !data) return setError(error?.message ?? 'Could not start the set-up.');
      setF({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret, uri: data.totp.uri });
    })();
    return () => { gone = true; };
  }, []);
  async function confirm(e: FormEvent) {
    e.preventDefault(); if (!f) return; setBusy(true); setError('');
    const problem = await verify(f.id, code);
    setBusy(false);
    if (problem) return setError(problem);
    onDone();
  }
  if (!f) return error ? <Notice>{error}</Notice> : <p className="muted">Preparing…</p>;
  return (
    <form onSubmit={confirm}>
      <ol className="steps">
        <li><b>Using this phone or computer?</b> Tap the button. Your phone opens its own code app (on iPhone: Passwords) and adds TalkAmigo Admin by itself.<br />
          <a className="btn primary" href={f.uri} style={{ marginTop: 8, textDecoration: 'none' }}>Add to my code app</a>
          <details style={{ marginTop: 10 }}><summary className="muted small">Other ways (scan from another screen, or type a key)</summary>
            <p className="small">Open an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, or Passwords on iPhone) and scan this square:</p>
            <img className="qr" src={f.qr.startsWith('data:') ? f.qr : 'data:image/svg+xml;utf8,' + encodeURIComponent(f.qr)} alt="QR code to scan with your authenticator app" width={180} height={180} />
            <p className="muted small">Can't scan? Type this key into the app instead: <code className="break">{f.secret}</code>{' '}
              <button type="button" className="btn small" onClick={() => { void navigator.clipboard?.writeText(f.secret).then(() => setCopied(true)).catch(() => {}); }}>{copied ? 'Copied' : 'Copy key'}</button></p>
          </details></li>
        <li><label htmlFor="first">Come back here and type the 6-digit code the app shows</label>
          <input id="first" className="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(clean(e.target.value))} /></li>
      </ol>
      {error && <Notice>{error}</Notice>}
      <button className="btn primary" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Turn on two-step sign-in'}</button>
    </form>
  );
}

// Shown on top of any page when the server asks for a fresh authenticator code before a sensitive action.
export function CodePrompt() {
  const [wait, setWait] = useState<((ok: boolean) => void) | null>(null);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    onCodeNeeded(() => new Promise<boolean>((done) => { setCode(''); setError(''); setWait(() => done); }));
    return () => onCodeNeeded(null);
  }, []);
  if (!wait) return null;
  const close = (ok: boolean) => { wait(ok); setWait(null); };
  async function check(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const { data } = await supabase.auth.mfa.listFactors();
    const f = data?.totp?.[0];
    const problem = f ? await verify(f.id, code) : 'Set up two-step sign-in first (My security).';
    setBusy(false);
    if (problem) return setError(problem);
    close(true);
  }
  return (
    <div className="veil top" role="dialog" aria-modal="true" aria-labelledby="cp-t"><form className="dialog" onSubmit={check}>
      <h2 id="cp-t">Confirm it's you</h2>
      <p>This action is sensitive. Type the 6-digit code showing in your authenticator app now.</p>
      <label htmlFor="again">Authenticator code</label>
      <input id="again" className="code" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(clean(e.target.value))} />
      {error && <Notice>{error}</Notice>}
      <div className="row end"><button type="button" className="btn" onClick={() => close(false)}>Cancel</button>
        <button className="btn primary" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm'}</button></div>
    </form></div>
  );
}

export function Security({ state, onChange }: { state: TwoStep; onChange: () => void }) {
  const [setup, setSetup] = useState(false); const [ask, setAsk] = useState(false); const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  async function off() {
    setBusy(true);
    const { data } = await supabase.auth.mfa.listFactors(); let err = '';
    for (const x of data?.all ?? []) { const r = await supabase.auth.mfa.unenroll({ factorId: x.id }); if (r.error) err = r.error.message; }
    setBusy(false); setAsk(false); setNote(err ? { kind: 'error', text: err } : { kind: 'ok', text: 'Two-step sign-in is off for your account.' }); onChange();
  }
  return (
    <Page title="My security" about="How you sign in to this site.">
      {note && <Notice kind={note.kind}>{note.text}</Notice>}
      <div className="card">
        <h2>Two-step sign-in {state.enrolled ? <span className="pill ok">On</span> : <span className="pill grey">Off</span>}</h2>
        <p>After the email code, the site also asks for a 6-digit code from an app on your phone. Someone who gets into your email still can't get in here. Money, prices, settings and team changes also ask for a fresh code when you do them.</p>
        {state.enrolled ? (
          state.required ? <p className="muted">Compulsory for everyone on the team, so it can't be turned off. New phone? Ask an owner to reset it in Team & roles, then set it up again at your next sign-in.</p>
            : <button className="btn danger" onClick={() => setAsk(true)}>Turn off two-step sign-in</button>
        ) : setup ? <Enrol onDone={() => { setSetup(false); setNote({ kind: 'ok', text: 'Two-step sign-in is on. You will be asked for an app code each time you sign in.' }); onChange(); }} />
          : <button className="btn primary" onClick={() => setSetup(true)}>Set up two-step sign-in</button>}
      </div>
      <div className="card"><h2>This session</h2><p className="muted">You are signed out automatically after 30 minutes without activity, and when you close the browser.</p></div>
      {ask && <Confirm title="Turn off two-step sign-in?" confirmLabel="Turn off" danger busy={busy} onCancel={() => setAsk(false)} onConfirm={off}><p>Your account will only be protected by the email code.</p></Confirm>}
    </Page>
  );
}
