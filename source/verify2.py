#!/usr/bin/env python3
"""Verify every question against a fetched source, then build data/questions.json.
Reads:  build/qbank.jsonl  (one JSON object per line)
        each object has: id, cat, type, q, choices|answer, explain, src(optional), v={lang,title,anchors}
Writes: apps/quiz/data/questions.json  (only verified questions)
        build/report.txt
"""
import json, os, re, sys, hashlib, urllib.parse, urllib.request, time

ROOT = '/downloads'
CACHE = os.path.join(ROOT, 'build', 'cache')
BANK = os.path.join(ROOT, 'build', 'qbank.jsonl')
OUT = os.path.join(ROOT, "apps", "quiz-fb", "data", "questions.json")

TRANS = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')

def norm(s):
    s = re.sub(r'[\u064B-\u0652\u0670\u0640]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا')
    s = s.replace('ى', 'ي').replace('ئ', 'ي').replace('ؤ', 'و').replace('ة', 'ه')
    s = s.translate(TRANS)
    s = re.sub(r'\s+', ' ', s)
    return s.lower()

def fetch(lang, title):
    api = 'https://%s.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&explaintext=1&redirects=1&titles=%s' % (lang, urllib.parse.quote(title))
    key = hashlib.md5(api.encode()).hexdigest()
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, key + '.json')
    if os.path.exists(p):
        raw = open(p, encoding='utf-8').read()
    else:
        req = urllib.request.Request(api, headers={'User-Agent': 'MaarefaQuiz/1.0 (maarefamohamed@gmail.com)'})
        raw = urllib.request.urlopen(req, timeout=40).read().decode('utf-8')
        open(p, 'w', encoding='utf-8').write(raw)
        time.sleep(0.2)
    try:
        d = json.loads(raw)
        pages = d['query']['pages']
        txt = ''
        for _, pg in pages.items():
            txt += pg.get('extract', '') or ''
        return txt
    except Exception as e:
        return ''

def main():
    items = []
    with open(BANK, encoding='utf-8') as f:
        for line in f:
            line = line.strip()
            if line:
                items.append(json.loads(line))
    ok, bad = [], []
    seen = set()
    for it in items:
        v = it.get('v') or {}
        txt = norm(fetch(v.get('lang', 'ar'), v.get('title', '')))
        anchors = [norm(a) for a in v.get('anchors', [])]
        miss = [a for a in anchors if a and a not in txt]
        if not txt:
            bad.append((it['id'], 'NO_SOURCE', v.get('title')))
        elif miss:
            bad.append((it['id'], 'MISSING:' + ' | '.join(miss), v.get('title')))
        elif it['id'] in seen:
            bad.append((it['id'], 'DUPLICATE_ID', ''))
        else:
            seen.add(it['id'])
            ok.append(it)
    out = {'version': 1, 'updated': time.strftime('%Y-%m-%d'),
           'questions': [strip(it) for it in ok]}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    with open(os.path.join(ROOT, 'build', 'report.txt'), 'w', encoding='utf-8') as f:
        f.write('total=%d ok=%d bad=%d\n' % (len(items), len(ok), len(bad)))
        for b in bad:
            f.write('%s %s %s\n' % b)
    print('total=%d ok=%d bad=%d' % (len(items), len(ok), len(bad)))
    for b in bad:
        print('FAIL', b[0], b[1], b[2])

def strip(it):
    q = {k: it[k] for k in ('id', 'cat', 'type', 'q', 'explain') if k in it}
    if it['type'] == 'mcq':
        q['choices'] = it['choices']
        q['answer'] = it['answer']
    else:
        q['answer'] = bool(it['answer'])
    if it.get('src'):
        q['src'] = it['src']
    return q

if __name__ == '__main__':
    main()
