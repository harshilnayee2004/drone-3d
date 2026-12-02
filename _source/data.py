import json, os, html, urllib.parse
SRC=os.path.dirname(os.path.abspath(__file__))
OUT=os.path.dirname(SRC)
C=json.load(open(os.path.join(SRC,'content.json'),encoding='utf-8'))
IM=json.load(open(os.path.join(SRC,'imgmap.json'),encoding='utf-8'))
P=json.load(open(os.path.join(SRC,'P.json'),encoding='utf-8'))
DOMAIN='https://miplsolns.com/'
e=lambda s: html.escape(str(s),quote=True)
YEAR=2026

def rel_of(url_or_name):
    n=url_or_name.split('/img/')[-1] if '/img/' in url_or_name else url_or_name
    return urllib.parse.unquote(n)
def has(name): return rel_of(name) in IM
def pic(name,alt,R,cls='',eager=False,sizes='(max-width:900px) 100vw, 50vw',cut=None):
    m=IM[rel_of(name)]; b=R+'assets/img/'+m['base']
    iscut = m['alpha'] if cut is None else cut
    parts=[]
    if m.get('sm4'):
        parts.append(f"{R}assets/img/{m['sm4']} 400w")
    if m.get('sm'):
        sm_tag=m['sm'].rsplit('-',1)[-1].split('.')[0]
        sm_w=sm_tag if sm_tag.isdigit() else '800'
        parts.append(f"{R}assets/img/{m['sm']} {sm_w}w")
    parts.append(f"{b}.webp {m['w']}w")
    srcset=', '.join(parts)
    c=(cls+' '+('cut' if iscut else 'cov')).strip()
    ld='eager" fetchpriority="high' if eager else 'lazy'
    return (f'<picture><source type="image/webp" srcset="{srcset}" sizes="{sizes}">'
            f'<img class="{c}" src="{b}.{m["fb"]}" width="{m["w"]}" height="{m["h"]}" alt="{e(alt)}" loading="{ld}" decoding="async"></picture>')
def full(name,R):
    m=IM[rel_of(name)]; return f"{R}assets/img/{m['base']}.webp"

def logo_svg(ids=False,tm=False,cls='mlogo',label='Maharshi Industries logo',hidden=False,R='',external=False):
    vb='54 1 446 369' if tm else '54 1 398 369'
    a=' aria-hidden="true" focusable="false"' if hidden else f' role="img" aria-label="{label}"'
    if external and not ids and not tm:
        return f'<svg class="{cls}" viewBox="{vb}" xmlns="http://www.w3.org/2000/svg"{a}><use href="{R}assets/logo/mipl-sprite.svg#mark"/></svg>'
    i=(lambda x:f' id="{x}"') if ids else (lambda x:'')
    t=f'<g class="tm"{i("mipl-tm")}><path d="{P["tm"]}"/></g>' if tm else ''
    return (f'<svg class="{cls}" viewBox="{vb}" xmlns="http://www.w3.org/2000/svg"{a}>'
      f'<g{i("mipl-blue")}><path{i("mipl-body-left")} class="bp" d="{P["body-left"]}"/><path{i("mipl-body-right")} class="bp" d="{P["body-right"]}"/><path{i("mipl-bar")} class="bar" d="{P["bar"]}"/></g>'
      f'<g{i("mipl-red")}><g{i("mipl-stem")} class="stem"><path d="{P["stem-top"]}"/><path d="{P["stem-base"]}"/></g><path{i("mipl-dot")} class="dot" d="{P["dot"]}"/></g>{t}</svg>')

cats={c['id']:c for c in C['productCategories']}
caps={c['id']:c for c in C['capabilities']}
rob=cats['robotics']; uw=[p for p in rob['products'] if p['id']=='underwater-rov'][0]
minirov=[p for p in rob['products'] if p['id']=='minirov-eod'][0]
first=lambda s: s.split('. ')[0].rstrip('.')+'.'
LINES=[
 dict(slug='robotics',title='Robotics',short='Robotics',label='Robotics',cat='robotics',hero='VIGILBOT.jpg',
   intro=rob['intro'],summary=caps['robotics']['summary'],products=[p for p in rob['products'] if p['id']!='underwater-rov'],
   gallery=['nuclear-decontamination-robot.png','firefighting-robot.png','dockcleaning-robot.png','vr-controlled-robot.png','minirov.png','our-capabilities-img-12.jpg','ndt-robot.png','ndt-boiler-inspection.jpg','ndt-oil-gas.jpeg','ndt-food-industry.jpg','Fire-fight-1-1536x1021.jpg','MiniROV.jpg'],
   kw=['Robotic','Robot'],sectors=['Defence','Nuclear','Oil & Gas','Public Safety','Infrastructure']),
 dict(slug='bomb-detection-disposal',title='Bomb Detection & Disposal (BDDS)',short='BDDS',label='Bomb Detection & Disposal (BDDS)',cat='bdds',hero='Telescopic-Manipulator-1-1536x864.jpg',
   intro=caps['bdds']['summary'],summary='Remote tools that let bomb disposal squads handle suspicious objects from a safe distance.',products=cats['bdds']['products'],
   gallery=['telescopic-manipulator.jpeg','telescopic-manipulator-demo.jpeg','TM ADGP.jpeg','tm-gp.jpeg','tm-cisf.jpeg','tm-jalandhar.jpeg','Training-Demonstartion-@-Tamilnadu-Commado-Force-1536x864.jpg','bomb-home-img.jpg','eod-robot-img.png','crot-system.png'],
   kw=['Telescopic'],related=('robotics','MiniROV – EOD Robot',minirov['description']),sectors=['Defence','Public Safety']),
 dict(slug='drones-uav',title='Drones & UAV',short='Drones & UAV',label='Drones & UAV',cat='drones-uav',hero='drone-banner.jpg',
   intro=cats['drones-uav']['intro'],summary=caps['drones-uav']['summary'],lead=cats['drones-uav'].get('lead'),products=cats['drones-uav']['products'],
   gallery=['drones/nano-fly-x.png','posters/drone-video.jpg','posters/vr-based-drone.jpg'],
   kw=['Drone'],sectors=['Defence','Public Safety']),
 dict(slug='underwater-rov',title='Underwater ROV',short='Underwater ROV',label='Underwater ROV',cat='robotics',hero='underwater-rov.png',
   intro=uw['description'],summary=first(uw['description']),products=[uw],gallery=['underwater-rov-1.jpeg','underwater-rov-2.jpeg','WhatsApp-Image-2024-06-01-at-5.19.54-PM-1.jpeg','WhatsApp-Image-2024-06-01-at-5.19.53-PM.jpeg'],kw=['Underwater','Fisheries'],sectors=['Defence','Infrastructure','Public Safety']),
 dict(slug='vr-ar',title='VR & AR Simulations',short='VR & AR',label='VR & AR Simulations',cat='vr-ar',hero='VR-in-Defence.png',
   intro=cats['vr-ar']['intro'],summary=caps['vr-ar']['summary'],products=cats['vr-ar']['products'],why=cats['vr-ar'].get('why'),lead=cats['vr-ar'].get('lead'),
   gallery=['mr-simulator.jpeg','nfsu-tripura.jpg','hhti_img.jpeg','virtual-tour.jpeg','driving-sim-1.jpg','VR-simulation-photos-1.jpeg','VR-in-Oil-Gas-1.jpg','education-sector-img.jpeg','Indian Naval Acadamy.png','CST.png','5da076c1-d1c5-4121-b3a6-1c9ce695535d.jpg'],
   kw=['VR','Mixed Reality'],sectors=['Defence','Nuclear','Oil & Gas','Education','Supply Chain / Logistics','Railways']),
 dict(slug='ai-ml',title='AI & Machine Learning',short='AI & ML',label='AI & Machine Learning',cat='ai-ml',hero='AI-based-accident-prevention-3.jpg',
   intro=cats['ai-ml']['intro'],summary=caps['ai-ml']['summary'],products=cats['ai-ml']['products'],
   gallery=['ai-technology.jpeg','divyachakshu.jpg','railway-ina.jpeg','day&night-view.png','qualitysystem.png','ppe-detection.jpg','DMS.jpg','RDAS.jpeg','Predictive-maintainace-phot-1536x827.jpg','027c6312-6ef7-454d-a728-a9d644b643f0.jpg','AI-based-accident-prevention-1.png'],
   kw=['AI','RDAS'],sectors=['Defence','Railways','Transportation','Oil & Gas','Public Safety']),
 dict(slug='iobt',title='Soldier Wearables (IoBT) — Internet of Battle Things',short='IoBT',label='Soldier wearables (IoBT)',cat='iobt',hero='iobt-system.jpg',
   intro='Connected, wearable systems that keep commanders aware of the health, status and location of their teams in the field.',
   summary='Wearable systems that report the health, threats and location of personnel in real time.',products=cats['iobt']['products'],
   gallery=['iobt-system.jpg','iobt-collage.jpg'],kw=[],sectors=['Defence','Public Safety'],generic_intro=True),
 dict(slug='industrial-automation',title='Industrial Automation',short='Automation',label='Industrial Automation',cat='industrial-automation',hero='industrial-automation-system.jpg',
   intro=cats['industrial-automation']['intro'],summary=cats['industrial-automation']['intro'],products=cats['industrial-automation']['products'],
   gallery=['industrial-automation-1.jpeg','industrial-automation-system.jpg','SOR-GUi.jpeg','melter-system.jpg','melter-system2.jpg','industrial-img-3.jpg'],kw=[],sectors=['Nuclear','Oil & Gas']),
 dict(slug='special-purpose-machinery',title='Special Purpose Machinery (SPM)',short='SPM',label='Special Purpose Machinery (SPM)',cat='spm',hero='melter-system.jpg',
   intro=cats['spm']['intro'],summary=first(cats['spm']['intro']),products=cats['spm']['products'],why=cats['spm'].get('why'),
   gallery=['melter-system.jpg','melter-system2.jpg','special-purpose-machine.jpg','special-purpose-machine-1.jpeg','special-purpose-machine-2.jpg','special-purpose-machine-3.png','industrial-spm-machine.png','ingot-unloading-system-img (1).jpg','Automatic-Basket-Placement-System-.png'],kw=[],sectors=['Nuclear','Infrastructure']),
]
for i,L in enumerate(LINES): L['n']=i+1

# showcase: one hero product per line
SHOW=[('Telescopic Manipulator','Bomb Detection & Disposal (BDDS)','telescopic-manipulator.jpeg','bomb-detection-disposal'),
 ('NANO FLY X & UAV','Drones & UAV','drones/nano-fly-x.png','drones-uav'),
 ('VIGILBOT','Robotics','VIGILBOT.jpg','robotics'),
 ('Underwater ROV','Underwater ROV','underwater-rov.png','underwater-rov'),
 ('VR & MR Simulators','VR & AR','mr-simulator.jpeg','vr-ar'),
 ('AI Divyachakshu & RDAS','AI & ML','divyachakshu.jpg','ai-ml'),
 ('Vitality & Distress Detection','Soldier wearables (IoBT)','iobt-system.jpg','iobt'),
 ('Shut-off Rod Automation','Industrial Automation','industrial-automation-1.jpeg','industrial-automation'),
 ('Melter Dismantling System','Special Purpose Machinery (SPM)','melter-system.jpg','special-purpose-machinery')]
SECTOR_IMG={'Defence':'VR-in-Defence.png','Nuclear':'Nuclear-Decontamination-robot.png','Railways':'railway-ina.jpeg','Oil & Gas':'NDT-Oil-Gas.jpeg',
 'Public Safety':'Fire-fight-1-1536x1021.jpg','Transportation':'AI-based-accident-prevention-3.jpg','Education':'education-sector-img.jpeg',
 'Supply Chain / Logistics':'VR-simulation-photos-1.jpeg','Dairy':'NDT-Food-Industry.jpg','Pharma':'NDT-robot.png','Power Plants':'ndt-boiler-inspection.jpg','Infrastructure':'underwater-rov-1.jpeg'}
EVENTS=C['events']; CLIENTS=C['clients']; CO=C['company']; CT=C['contact']
def client_img(c): return ('client/'+rel_of(c['logo']).split('/')[-1]) if c.get('logo') else ''
def cname(c): return c['name'].replace(' (identified from emblem; please confirm)','')

