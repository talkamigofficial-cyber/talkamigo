import json,subprocess,sys
REF='geocnrdnmcvadmbfnuyn'
def q(sql):
    import time
    for attempt in range(6):   # the management interface limits how fast we may ask: wait and try again
        r=subprocess.run(['curl','-s','-X','POST','-H','Authorization: Bearer proxy-injected','-H','Content-Type: application/json',f'https://api.supabase.com/v1/projects/{REF}/database/query','-d',json.dumps({'query':sql})],capture_output=True,text=True)
        if 'ThrottlerException' not in r.stdout: break
        time.sleep(15)
    try: return json.loads(r.stdout)
    except Exception: return r.stdout
def as_user(uid, sql, aal='aal2', code_age=0):
    """Run SQL as this person. By default as a fully signed-in session (second step passed, authenticator code just typed).
    aal='aal1' = only the email code; code_age = seconds since the authenticator code was typed."""
    if not uid: return q("set local role anon; "+sql)
    import time
    claims={"sub":uid,"role":"authenticated","aal":aal,"amr":[{"method":"otp","timestamp":int(time.time())-code_age-5}]}
    if aal=='aal2': claims["amr"].insert(0,{"method":"totp","timestamp":int(time.time())-code_age})
    return q(f"set local role authenticated; set local request.jwt.claims = '{json.dumps(claims)}'; "+sql)
if __name__=='__main__': print(q(sys.stdin.read()))
