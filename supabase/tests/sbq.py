import json,subprocess,sys
REF='geocnrdnmcvadmbfnuyn'
def q(sql):
    r=subprocess.run(['curl','-s','-X','POST','-H','Authorization: Bearer proxy-injected','-H','Content-Type: application/json',f'https://api.supabase.com/v1/projects/{REF}/database/query','-d',json.dumps({'query':sql})],capture_output=True,text=True)
    try: return json.loads(r.stdout)
    except Exception: return r.stdout
def as_user(uid, sql):
    pre=f"set local role authenticated; set local request.jwt.claims = '{{\"sub\":\"{uid}\",\"role\":\"authenticated\"}}';" if uid else "set local role anon;"
    return q(pre+" "+sql)
if __name__=='__main__': print(q(sys.stdin.read()))
