"""Extract only RSS headline metadata. No HTML, images, enclosures or article bodies."""
import sys, json, re, html, xml.etree.ElementTree as ET
raw=sys.stdin.buffer.read(2*1024*1024+1)
if len(raw)>2*1024*1024 or re.search(rb'<!\s*(?:DOCTYPE|ENTITY)',raw,re.I):
    raise ValueError('Unsafe or oversized feed')
root=ET.fromstring(raw)
if root.tag!='rss' or root.find('channel') is None:
    raise ValueError('Expected RSS')
def clean(t):
    t=html.unescape(t or '')
    if '<' in t or '>' in t: return ''
    return ' '.join(t.split())
data=[]
for item in root.find('channel').findall('item')[:60]:
    data.append(dict(title=clean(item.findtext('title')),link=clean(item.findtext('link')),date=clean(item.findtext('pubDate')),categories=[clean(e.text)[:160] for e in item.findall('category')[:30]]))
sys.stdout.write(json.dumps(data,ensure_ascii=True))
