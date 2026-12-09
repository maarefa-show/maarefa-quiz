import json, os, hashlib
SRC='/downloads/build/qbank.jsonl'
OUT='/downloads/apps/quiz-fb/data'
CATS=[('geography','جغرافيا'),('history','تاريخ'),('tech','تقنية'),('selfdev','تطوير ذات'),('general','معلومات عامة'),('egypt','مصر والعالم')]
CMAP={name:fid for fid,name in CATS}
rows=[json.loads(l) for l in open(SRC,encoding='utf-8')]
verified={json.loads(l)['id']:json.loads(l) for l in open(SRC,encoding='utf-8')}
q=json.load(open(os.path.join(OUT,'questions.json'),encoding='utf-8'))['questions']
okids={x['id'] for x in q}
COMMON_ELEMENTS=set("ذهب فضة حديد نحاس أكسجين هيدروجين كربون نيتروجين صوديوم كالسيوم كلور كبريت فوسفور يود زئبق رصاص ألومنيوم سيليكون بوتاسيوم ماغنسيوم زنك نيكل تيتانيوم كروم منغنيز فلور هيليوم نيون أرغون بلاتين قصدير كوبالت بروم".split())
COMMON_COUNTRIES=set("مصر السعودية الأردن المغرب تونس الجزائر ليبيا السودان سوريا لبنان العراق اليمن الكويت قطر البحرين الإمارات تركيا إيران الولايات المتحدة فرنسا إيطاليا إسبانيا ألمانيا المملكة المتحدة روسيا الصين اليابان الهند البرازيل الأرجنتين المكسيك كندا أستراليا اليونان هولندا بلجيكا السويد النرويج سويسرا النمسا بولندا أوكرانيا الدنمارك فنلندا".split())

def diff(item):
    q=item['q']; cat=item['cat']
    ans = item['choices'][item['answer']] if item.get('type')=='mcq' else ('صح' if item.get('answer') else 'غلط')
    s=0
    import re as _re
    if 'وقعت سنة' in q or 'سنة وقوع' in q: s+=3
    elif _re.search(r'سنة|عام', q) and _re.search(r'\d{3,4}', str(ans)): s+=2
    if 'معركة' in q or 'حصار' in q or 'مذبحة' in q: s+=1
    isel = ('الرمز' in q or 'رمز' in q)
    if isel:
        el=[w for w in COMMON_ELEMENTS if w in q or w in str(ans)]
        s+= 0 if el else 3
    elif cat=='تقنية': s+=1
    if 'عاصمة' in q or 'عاصمتها' in q:
        c=[w for w in COMMON_COUNTRIES if w in q or w in str(ans)]
        s+= 0 if c else 3
    if 'عملة' in q: s+=1
    if 'محافظة' in q: s+=1
    if 'قارة' in q: s-=1
    if 'جبل' in q: s+=2
    if 'نهر' in q or 'بحيرة' in q: s+=1
    if any(w in q for w in ('اكتشف','مين اكتشف','من اكتشف')): s+=2
    if cat=='مصر والعالم' and any(w in q for w in ('متحف','مقابر','معبد','قصر','تل ')): s+=1
    if 'عدد' in q or 'يقيس' in q: s+=1
    if cat=='تطوير ذات':
        if item.get('type')=='tf': s-=1
        else:
            s+=1
            if any(w in q for w in ('تأثير','نظرية','مبدأ','قاعدة','قانون','أسلوب','تقنية')): s+=2
    if item.get('type')=='tf': s-=1
    if len(item.get('choices') or [])>4: s+=1
    d = 1 if s<=0 else (2 if s<=2 else 3)
    return d

files={}
for item in q:
    src=verified[item['id']]
    cat=CMAP.get(src['cat'],'general')
    item['d']=diff(src)
    files.setdefault(cat,[]).append(item)
os.makedirs(OUT,exist_ok=True)
index={'version':2,'updated':__import__('time').strftime('%Y-%m-%d'),'categories':[]}
for cid,name in CATS:
    items=files.get(cid,[])
    with open(os.path.join(OUT,cid+'.json'),'w',encoding='utf-8') as f:
        json.dump({'category':name,'questions':items},f,ensure_ascii=False)
    index['categories'].append({'id':cid,'name':name,'file':'data/%s.json'%cid,'count':len(items),
        'easy':sum(1 for x in items if x['d']==1),'medium':sum(1 for x in items if x['d']==2),'hard':sum(1 for x in items if x['d']==3)})
index['total']=sum(c['count'] for c in index['categories'])
json.dump(index,open(os.path.join(OUT,'index.json'),'w',encoding='utf-8'),ensure_ascii=False,indent=1)
os.path.exists(os.path.join(OUT,'questions.json')) and os.remove(os.path.join(OUT,'questions.json'))
print(json.dumps({'total':index['total'],'cats':[(c['id'],c['count']) for c in index['categories']]},ensure_ascii=False))
