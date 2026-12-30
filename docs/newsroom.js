// Newsroom filtering uses validated, static headlines only; never contacts publishers.
(function newsRoom(){
 const root=document.getElementById('newsroom-results'),tools=document.getElementById('newsroom-filters');
 if(!root||!tools)return;
 const front=document.getElementById('newsroom-front'),status=document.getElementById('newsroom-count'),empty=document.getElementById('newsroom-no-matches');
 const search=document.getElementById('newsroom-search'),clear=document.getElementById('newsroom-clear');
 const topicButtons=[...tools.querySelectorAll('[data-news-topic]')],regionButtons=[...tools.querySelectorAll('[data-news-area]')];
 const regions=[...root.querySelectorAll('[data-news-region-section]')],sections=[...root.querySelectorAll('[data-news-section]')],cards=[...root.querySelectorAll('[data-news-entry]')];
 let topic='',area='';
 const tally=n=>n+' headline'+(n===1?'':'s');
 function update(){
  const query=search.value.trim().toLocaleLowerCase(),filtered=Boolean(topic||area||query);
  let matches=0,explicitEmpty=false;
  if(front)front.hidden=filtered;
  for(const card of cards){
   const matched=(!topic||card.dataset.newsCategory===topic)&&(!area||card.dataset.newsRegion===area)&&(!query||card.textContent.toLocaleLowerCase().includes(query));
   card.hidden=!matched||(!filtered&&card.dataset.newsFeatured==='true');
   if(matched)matches++;
  }
  for(const section of sections){
   const entries=[...section.querySelectorAll('[data-news-entry]')],visible=entries.filter(x=>!x.hidden).length;
   const frontOnly=section.querySelector('[data-news-front-topic]');
   if(frontOnly)frontOnly.hidden=filtered;
   section.hidden=filtered&&!visible;
   const count=section.querySelector('[data-news-count]');
   if(count)count.textContent=tally(filtered?visible:entries.length);
  }
  for(const region of regions){
   const entries=[...region.querySelectorAll('[data-news-entry]')],visible=entries.filter(x=>!x.hidden).length;
   const missing=region.querySelector('[data-news-empty-region]'),frontOnly=region.querySelector('[data-news-front-region]');
   const showMissing=Boolean(missing)&&(!filtered||(area===region.dataset.newsRegionSection&&!topic&&!query));
   if(missing)missing.hidden=!showMissing;
   if(frontOnly)frontOnly.hidden=filtered;
   region.hidden=filtered&&!visible&&!showMissing;
   if(showMissing&&!region.hidden)explicitEmpty=true;
   const count=region.querySelector('[data-news-region-count]');
   if(count)count.textContent=tally(filtered?visible:entries.length);
  }
  for(const button of topicButtons)button.setAttribute('aria-pressed',String(button.dataset.newsTopic===topic));
  for(const button of regionButtons)button.setAttribute('aria-pressed',String(button.dataset.newsArea===area));
  status.textContent=tally(matches)+(filtered?' matching your filters':' across all regions');
  empty.hidden=matches!==0||explicitEmpty;
  clear.hidden=!filtered;
 }
 for(const button of topicButtons)button.addEventListener('click',()=>{topic=button.dataset.newsTopic;update();});
 for(const button of regionButtons)button.addEventListener('click',()=>{area=button.dataset.newsArea;update();});
 search.addEventListener('input',update);
 clear.addEventListener('click',()=>{topic='';area='';search.value='';update();regionButtons[0]?.focus();});
 tools.hidden=false;update();
})();
