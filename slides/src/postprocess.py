#!/usr/bin/env python3
"""postprocess.py deck.pptx

1. Morph transition on every slide (fade fallback); slower on sequences.
2. Yolo: on slides with "!!yolo", the three puppets wiggle and the body breathes (auto, looping).
3. Click builds: shapes named "bN-..." fade in on click N.
4. Speaker notes "[N s] ..." become "[m:ss · N s] ..." (running time); "[0 s] Hidden" slides are hidden.
"""
import re, sys, zipfile, shutil, json, html, os
NOTES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'notes.json')))
occ = {}; missing = []
norm = lambda x: re.sub(r'\s+', '', html.unescape(x or ''))
NOTES = {norm(k): v for k, v in NOTES.items()}

src = sys.argv[1]; tmp = src + '.tmp'
P14 = 'http://schemas.microsoft.com/office/powerpoint/2010/main'
MORPH = ('<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">'
         '<mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159">'
         f'<p:transition xmlns:p14="{P14}" spd="slow" p14:dur="{{dur}}"><p159:morph option="byObject"/></p:transition></mc:Choice>'
         '<mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>')

class Ids:
    def __init__(self): self.n = 2
    def __call__(self): self.n += 1; return self.n

def emph_rot(ids, spid, by, dur, delay, node):
    return (f'<p:par><p:cTn id="{ids()}" presetID="8" presetClass="emph" presetSubtype="0" repeatCount="indefinite" autoRev="1" fill="hold" nodeType="{node}">'
            f'<p:stCondLst><p:cond delay="{delay}"/></p:stCondLst><p:childTnLst><p:animRot by="{by}"><p:cBhvr>'
            f'<p:cTn id="{ids()}" dur="{dur}" fill="hold"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl>'
            '<p:attrNameLst><p:attrName>r</p:attrName></p:attrNameLst></p:cBhvr></p:animRot></p:childTnLst></p:cTn></p:par>')

def emph_scale(ids, spid, pct, dur, delay, node):
    v = int(pct * 1000)
    return (f'<p:par><p:cTn id="{ids()}" presetID="6" presetClass="emph" presetSubtype="0" repeatCount="indefinite" autoRev="1" fill="hold" nodeType="{node}">'
            f'<p:stCondLst><p:cond delay="{delay}"/></p:stCondLst><p:childTnLst><p:animScale><p:cBhvr>'
            f'<p:cTn id="{ids()}" dur="{dur}" fill="hold"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr>'
            f'<p:by x="{v}" y="{v}"/></p:animScale></p:childTnLst></p:cTn></p:par>')

def entr_fade(ids, spid, node):
    return (f'<p:par><p:cTn id="{ids()}" presetID="10" presetClass="entr" presetSubtype="0" fill="hold" grpId="0" nodeType="{node}">'
            f'<p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            f'<p:set><p:cBhvr><p:cTn id="{ids()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>'
            f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
            '<p:to><p:strVal val="visible"/></p:to></p:set>'
            f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{ids()}" dur="500"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>'
            '</p:childTnLst></p:cTn></p:par>')

def group(ids, effects, auto):
    cond = '<p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>' if auto else '<p:cond delay="indefinite"/>'
    return (f'<p:par><p:cTn id="{ids()}" fill="hold"><p:stCondLst>{cond}</p:stCondLst><p:childTnLst>'
            f'<p:par><p:cTn id="{ids()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            + ''.join(effects) + '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>')

def timing(xml):
    shapes = {name: (int(i), tag) for tag, i, name in re.findall(r'<p:(sp|pic)>\s*<p:nv\w+Pr>\s*<p:cNvPr id="(\d+)" name="([^"]+)"', xml)}
    if not shapes:  # tolerate attribute order / whitespace differences
        for m in re.finditer(r'<p:(sp|pic)>.*?<p:cNvPr id="(\d+)" name="([^"]+)"', xml, re.S): shapes[m.group(3)] = (int(m.group(2)), m.group(1))
    ids = Ids(); groups = []; bld = []
    if '!!yolo' in shapes:
        eff = []
        for k, (name, by, dur) in enumerate([('!!pup-blue', 900000, 650), ('!!pup-yellow', -900000, 700), ('!!pup-pink', 1100000, 600)]):
            if name in shapes: eff.append(emph_rot(ids, shapes[name][0], by, dur, k * 180, 'afterEffect' if not eff else 'withEffect'))
        eff.append(emph_scale(ids, shapes['!!yolo'][0], 103, 1500, 0, 'withEffect' if eff else 'afterEffect'))
        groups.append(group(ids, eff, auto=True))
    steps = {}
    for name, (spid, tag) in shapes.items():
        m = re.match(r'b(\d+)-', name)
        if m: steps.setdefault(int(m.group(1)), []).append((spid, tag))
    for n in sorted(steps):
        eff = [entr_fade(ids, spid, 'clickEffect' if k == 0 else 'withEffect') for k, (spid, tag) in enumerate(sorted(steps[n]))]
        groups.append(group(ids, eff, auto=False))
        bld += [f'<p:bldP spid="{spid}" grpId="0" animBg="1"/>' for spid, tag in steps[n] if tag == 'sp']
    if not groups: return xml
    t = ('<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
         '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>' + ''.join(groups) +
         '</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
         '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>'
         + (f'<p:bldLst>{"".join(bld)}</p:bldLst>' if bld else '') + '</p:timing>')
    i = xml.index('</mc:AlternateContent>', xml.index('</p:clrMapOvr>')) + len('</mc:AlternateContent>')
    return xml[:i] + t + xml[i:]

with zipfile.ZipFile(src) as z:
    names = z.namelist()
    data = {n: z.read(n) for n in names}
slides = sorted([n for n in names if re.match(r'ppt/slides/slide\d+\.xml$', n)], key=lambda n: int(re.findall(r'\d+', n)[0]))
notes_of = {}
for n in slides:
    rel = data[n.replace('slides/', 'slides/_rels/') + '.rels'].decode()
    m = re.search(r'notesSlides/(notesSlide\d+\.xml)', rel)
    if m: notes_of[n] = 'ppt/notesSlides/' + m.group(1)

def title_of(xml):
    m = re.search(r'name="!!title".*?</p:sp>', xml, re.S)
    return ''.join(re.findall(r'<a:t>([^<]*)</a:t>', m.group(0))) if m else None

prev = None; clock = 0; stats = {'anim': 0, 'build': 0, 'hidden': 0}
for n in slides:
    xml = data[n].decode()
    t = title_of(xml)
    dur = 1600 if t and t == prev else 1000
    prev = t
    xml = xml.replace('</p:clrMapOvr>', '</p:clrMapOvr>' + MORPH.format(dur=dur), 1)
    before = xml; xml = timing(xml)
    if xml != before: stats['anim' if '!!yolo' in xml else 'build'] += 1
    nn = notes_of.get(n)
    if nn:
        nx = data[nn].decode()
        key = norm(t); occ[key] = occ.get(key, -1) + 1
        entry = NOTES.get(key, [])
        sec, text = (entry[occ[key]] if occ[key] < len(entry) else (None, None))
        if sec is None:  # fall back to the "[N s] text" written by the generator
            m = re.search(r'<a:t>\[(\d+) s\] ?([^<]*)</a:t>', nx); sec = int(m.group(1)) if m else 0; text = html.unescape(m.group(2)) if m else ''
            missing.append(t)
        if sec == 0:
            xml = xml.replace('<p:sld ', '<p:sld show="0" ', 1); stats['hidden'] += 1; label = '[backup, hidden]'
        elif n == slides[-1]:
            label = f'[{clock // 60}:{clock % 60:02d} · Q&A]'
        else:
            label = f'[{clock // 60}:{clock % 60:02d} · {sec} s]'; clock += sec
        lines = [label] + text.split('\n')
        paras = ''.join(f'<a:p><a:r><a:rPr lang="en-US" sz="1600" dirty="0"/><a:t>{html.escape(l, quote=False)}</a:t></a:r></a:p>' for l in lines)
        nx = re.sub(r'(<p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>).*?(</p:txBody>)', lambda m: m.group(1) + paras + m.group(2), nx, count=1, flags=re.S)
        data[nn] = nx.encode()
    data[n] = xml.encode()

with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
    for n in names:
        if n.endswith('/'): continue
        z.writestr(n, data[n])
shutil.move(tmp, src)
print('notes missing for:', sorted(set(missing))) if missing else None
print(f"{len(slides)} slides · talk length {clock // 60}:{clock % 60:02d} · yolo-animated {stats['anim']} · click builds {stats['build']} · hidden {stats['hidden']}")
