"""Extract RSS metadata; only consider brief, explicitly open-licensed publisher excerpts."""
import sys, json, re, html, xml.etree.ElementTree as ET
from html.parser import HTMLParser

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

# Require an item-level, machine-readable license. A generic website or
# channel license, an ordinary RSS description, or a CC label in article text
# is not sufficient. No non-commercial, no-derivatives or unknown licenses.
LICENSE_TAGS={
    '{http://creativecommons.org/ns#}license',
    '{http://backend.userland.com/creativeCommonsRssModule}license',
    '{http://purl.org/dc/terms/}license'
}
RDF_RESOURCE='{http://www.w3.org/1999/02/22-rdf-syntax-ns#}resource'
CC_ALLOWED={f'https://creativecommons.org/licenses/by/{v}/' for v in ('2.0','2.5','3.0','4.0')}
CC_ALLOWED.update(f'https://creativecommons.org/licenses/by-sa/{v}/' for v in ('2.0','2.5','3.0','4.0'))
CC_ALLOWED.add('https://creativecommons.org/publicdomain/zero/1.0/')

def canonical_license(s):
    s=(s or '').strip()
    if s.startswith('http://creativecommons.org/'): s='https://'+s[7:]
    if s and not s.endswith('/'): s+='/'
    return s if s in CC_ALLOWED else None

def item_license(item):
    tags=[e for e in item if e.tag in LICENSE_TAGS]
    if not tags: return None
    vals=[]
    for e in tags:
        # If a publisher asserts more than one license, accept only an
        # unambiguous identical canonical value.
        if len(e): return None
        if e.text and e.text.strip() and e.get(RDF_RESOURCE) and canonical_license(e.text)!=canonical_license(e.get(RDF_RESOURCE)): return None
        vals.append(canonical_license(e.get(RDF_RESOURCE) or e.text))
    return vals[0] if vals[0] and all(v==vals[0] for v in vals) else None

class PlainExcerpt(HTMLParser):
    """Allow simple formatting; reject embedded content, markup or hidden text."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts=[]; self.invalid=False
    def handle_starttag(self,tag,attrs):
        if tag not in {'p','br','b','strong','i','em','a','span'} or any(k!='href' or tag!='a' for k,v in attrs):
            self.invalid=True
        if tag in {'p','br'}: self.parts.append(' ')
    def handle_endtag(self,tag):
        if tag not in {'p','br','b','strong','i','em','a','span'}: self.invalid=True
        if tag=='p': self.parts.append(' ')
    def handle_data(self,data): self.parts.append(data)
    def handle_comment(self,data): self.invalid=True
    def handle_decl(self,decl): self.invalid=True
    def handle_pi(self,data): self.invalid=True

def short_excerpt(item):
    license=item_license(item)
    if not license: return None
    author=clean(item.findtext('{http://purl.org/dc/elements/1.1/}creator') or item.findtext('author'))
    if author and (len(author)>100 or '@' in author or re.search(r'https?://|[\x00-\x1f\x7f]',author)): return None
    if '/licenses/' in license and not author: return None
    desc=item.find('description')
    if desc is None or len(desc) or not desc.text or len(desc.text)>1500: return None
    raw=html.unescape(desc.text)
    parser=PlainExcerpt()
    try: parser.feed(raw); parser.close()
    except Exception: return None
    if parser.invalid: return None
    text=' '.join(''.join(parser.parts).split())
    if not text or any(c in text for c in '<>') or re.search(r'[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]',text): return None
    # Keep the complete publisher-supplied short excerpt; do not cut into a
    # sentence or guess whether a longer article's opening is a summary.
    words=text.split()
    if not 8<=len(words)<=35 or not 45<=len(text)<=240: return None
    if not re.search(r'[.!?]["”’\)]?$',text) or text.endswith(('...','…')): return None
    if re.search(r'\b(?:subscribe|newsletter|advertisement|read more|click here|the post .* appeared first on)\b|https?://',text,re.I): return None
    title=clean(item.findtext('title'))
    if re.sub(r'\W+','',text).casefold()==re.sub(r'\W+','',title).casefold(): return None
    return {'text':text,'author':author,'license':license}

data=[]
for item in root.find('channel').findall('item')[:60]:
    row=dict(title=clean(item.findtext('title')),link=clean(item.findtext('link')),date=clean(item.findtext('pubDate')),categories=[clean(e.text)[:160] for e in item.findall('category')[:30]])
    excerpt=short_excerpt(item)
    if excerpt: row['excerpt']=excerpt
    data.append(row)
sys.stdout.write(json.dumps(data,ensure_ascii=True))
