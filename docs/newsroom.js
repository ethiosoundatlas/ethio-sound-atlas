// Newsroom filtering and compact category lists use validated, static headlines only.
(function newsRoom(){
 const root=document.getElementById('newsroom-results'),tools=document.getElementById('newsroom-filters');
 if(!root||!tools)return;
 const front=document.getElementById('newsroom-front'),status=document.getElementById('newsroom-count'),empty=document.getElementById('newsroom-no-matches');
 const search=document.getElementById('newsroom-search'),clear=document.getElementById('newsroom-clear');
 const topicButtons=[...tools.querySelectorAll('[data-news-topic]')],regionButtons=[...tools.querySelectorAll('[data-news-area]')];
 const regions=[...root.querySelectorAll('[data-news-region-section]')],sections=[...root.querySelectorAll('[data-news-section]')],cards=[...root.querySelectorAll('[data-news-entry]')];
 const expanded=new Set(),limit=5;
 let topic='',area='';
 const tally=n=>n+' headline'+(n===1?'':'s');
 function update(){
  const query=search.value.trim().toLocaleLowerCase(),filtered=Boolean(topic||area||query);
  const matched=new Set(),eligible=new Set();
  let explicitEmpty=false;
  if(front)front.hidden=filtered;
  for(const card of cards){
   if((!topic||card.dataset.newsCategory===topic)&&(!area||card.dataset.newsRegion===area)&&(!query||(card.dataset.searchText||card.textContent.toLocaleLowerCase()).includes(query))){
    matched.add(card);
    if(filtered||card.dataset.newsFeatured!=='true')eligible.add(card);
   }
   card.hidden=!eligible.has(card);
  }
  for(const section of sections){
   const entries=[...section.querySelectorAll('[data-news-entry]')].filter(x=>eligible.has(x));
   const more=section.querySelector('[data-news-more]'),isExpanded=expanded.has(section),canExpand=entries.length>limit;
   if(more){
    if(!isExpanded)entries.slice(limit).forEach(card=>card.hidden=true);
    more.hidden=!canExpand;
    more.setAttribute('aria-expanded',String(canExpand&&isExpanded));
    more.textContent=!canExpand?'View more':isExpanded?'Show fewer headlines':'View '+(entries.length-limit)+' more headline'+(entries.length-limit===1?'':'s');
   }
   section.hidden=!entries.length;
   const count=section.querySelector('[data-news-count]');
   if(count)count.textContent=tally(entries.length);
  }
  for(const region of regions){
   const entries=[...region.querySelectorAll('[data-news-entry]')],matching=entries.filter(x=>matched.has(x)).length,visible=entries.filter(x=>eligible.has(x)).length;
   const missing=region.querySelector('[data-news-empty-region]'),frontOnly=region.querySelector('[data-news-front-region]');
   const showMissing=Boolean(missing)&&(!filtered||(area===region.dataset.newsRegionSection&&!topic&&!query));
   if(missing)missing.hidden=!showMissing;
   if(frontOnly)frontOnly.hidden=filtered||Boolean(visible);
   region.hidden=filtered&&!matching&&!showMissing;
   if(showMissing&&!region.hidden)explicitEmpty=true;
   const count=region.querySelector('[data-news-region-count]');
   if(count)count.textContent=tally(filtered?matching:entries.length);
  }
  for(const button of topicButtons)button.setAttribute('aria-pressed',String(button.dataset.newsTopic===topic));
  for(const button of regionButtons)button.setAttribute('aria-pressed',String(button.dataset.newsArea===area));
  status.textContent=tally(matched.size)+(filtered?' matching your filters':' across all regions');
  empty.hidden=matched.size!==0||explicitEmpty;
  clear.hidden=!filtered;
 }
 const reset=()=>{expanded.clear();update();};
 for(const section of sections){
  const more=section.querySelector('[data-news-more]');
  if(more)more.addEventListener('click',()=>{if(expanded.has(section))expanded.delete(section);else expanded.add(section);update();});
 }
 for(const button of topicButtons)button.addEventListener('click',()=>{topic=button.dataset.newsTopic;reset();});
 for(const button of regionButtons)button.addEventListener('click',()=>{area=button.dataset.newsArea;reset();});
 search.addEventListener('input',reset);
 clear.addEventListener('click',()=>{topic='';area='';search.value='';reset();regionButtons[0]?.focus();});
 tools.hidden=false;update();
})();
