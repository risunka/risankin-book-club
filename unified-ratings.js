/* Единый рейтинг: исходная оценка клуба + по одной оценке каждого читателя. */
(()=>{'use strict';
const books=[
 {"slug":"star-ticket","title":"Звёздный билет","author":"В. Аксёнов","base":9.6,"ids":["book-275acca99856","star-ticket"],"spineClass":"pb9"},
 {"slug":"hotel","title":"Отель «У погибшего альпиниста»","author":"Стругацкие","base":9,"ids":["book-0d3417e98698","hotel"],"spineClass":"pb1"},
 {"slug":"gone-with-the-wind","title":"Унесённые ветром","author":"М. Митчелл","base":8.8,"ids":["book-9ea2ceb546c7","gone-with-the-wind"],"spineClass":"pb2"},
 {"slug":"poor-prince","title":"Бедный принц","author":"А. Куприн","base":8.3,"ids":["book-128ea9287192","poor-prince"],"spineClass":"pb3"},
 {"slug":"reader","title":"Чтец","author":"Б. Шлинк","base":8.2,"ids":["book-796a9b734d3b","reader"],"spineClass":"pb4"},
 {"slug":"fight-club","title":"Бойцовский клуб","author":"Ч. Паланик","base":8,"ids":["book-a63c44b42961","fight-club"],"spineClass":"pb5"},
 {"slug":"uncle-vanya","title":"Дядя Ваня","author":"А. Чехов","base":8,"ids":["book-af6fa7337ee9","uncle-vanya"],"spineClass":"pb6"},
 {"slug":"we-can-remember-it-for-you-wholesale","title":"Мы вам всё припомним","author":"Ф. Дик","base":7.6,"ids":["book-62a0bcbf4766","we-can-remember-it-for-you-wholesale"],"spineClass":"pb7"},
 {"slug":"burn-the-barn","title":"Сжечь сарай","author":"Х. Мураками","base":7.5,"ids":["book-110ec416d51e","burn-the-barn"],"spineClass":"pb8"},
 {"slug":"if-cats-disappeared","title":"Если все кошки в мире исчезнут","author":"Г. Кавамура","base":7.5,"ids":["book-186c9b6e72ef","if-cats-disappeared"],"spineClass":"pb11"},
 {"slug":"yellowface","title":"Йеллоуфейс","author":"Р. Куанг","base":7.4,"ids":["book-c7fc6196cd2a","yellowface"],"spineClass":"pb12"},
 {"slug":"timequake","title":"Времетрясение","author":"К. Воннегут","base":7.3,"ids":["book-7bd1d58140f9","timequake"],"spineClass":"pb13"},
 {"slug":"dancing-shiva","title":"Танцующий Шива","author":"В. Шукшин","base":6.8,"ids":["book-4a1f5397047e","dancing-shiva"],"spineClass":"pb14"},
 {"slug":"busy-man","title":"Занятой человек","author":"В. Набоков","base":6.8,"ids":["book-c77447760a38","busy-man"],"spineClass":"pb15"},
 {"slug":"necroment","title":"Некромент","author":"В. Пелевин","base":6.6,"ids":["book-345963e5d031","necroment"],"spineClass":"pb16"},
 {"slug":"all-summer-in-a-day","title":"Всё лето в один день","author":"Р. Брэдбери","base":6.6,"ids":["book-790ed68d8cd6","all-summer-in-a-day"],"spineClass":"pb17"},
 {"slug":"dollar-and-twenty-cents","title":"Доллар и двадцать центов","author":"Ч. Буковски","base":5.5,"ids":["book-571926256b13","dollar-and-twenty-cents"],"spineClass":"pb18"},
 {"slug":"captain-rybnikov","title":"Штабс-капитан Рыбников","author":"А. Куприн","base":5.3,"ids":["book-0c3e5bf169f2","captain-rybnikov"],"spineClass":"pb10"}
];
const endpoint='https://ucdbshgntaqtojsuzvqb.supabase.co';
const anonKey='sb_publishable_4MG1e0_NkmBoFfV4o6-v4g_oAAeeDfv';
const format=n=>n.toFixed(1).replace('.',',');
function canonical(id){const b=books.find(b=>b.ids.includes(id));return b?b.slug:id;}
async function load(){
 const all=[];
 const pageSize=1000;
 for(let offset=0;;offset+=pageSize){
  const response=await fetch(endpoint+'/rest/v1/public_book_rating_totals?select=book_id,rating_sum,rating_count&order=book_id',{
   headers:{apikey:anonKey,Range:offset+'-'+(offset+pageSize-1)}
  });
  if(!response.ok)throw new Error('HTTP '+response.status);
  const rows=await response.json();
  if(!Array.isArray(rows))throw new Error('Некорректный ответ сервера');
  all.push(...rows);
  if(rows.length<pageSize)break;
 }
 return calculate(all);
}
function calculate(rows){
 const ratings={};
 for(const b of books)ratings[b.slug]={...b,score:b.base,count:0,sum:0};
 for(const row of rows){
  const item=ratings[canonical(row.book_id)];
  const sum=Number(row.rating_sum),count=Number(row.rating_count);
  if(item&&Number.isSafeInteger(count)&&count>0&&Number.isSafeInteger(sum)&&sum>=count&&sum<=10*count){
   item.sum+=sum;
   item.count+=count;
  }
 }
 for(const item of Object.values(ratings))item.score=(item.base+item.sum)/(item.count+1);
 return ratings;
}
function updateBookPage(ratings){
 const review=document.getElementById('readerReviews');
 const slug=canonical(review?.dataset.bookId||location.pathname.split('/').pop().replace(/\.html$/,''));
 const r=ratings[slug];if(!r)return;
 const main=document.querySelector('.hero .rating, .top .score');
 if(main){const small=main.querySelector('small,span');main.textContent=format(r.score)+' ';if(small)main.append(small);else main.append(' / 10');}
 const kicker=document.querySelector('.meta .kicker');if(kicker&&/рейтинге клуба/.test(kicker.textContent))kicker.textContent='Оценка клуба и читателей';
 if(main){const info=main.parentElement.querySelector('[data-rating-info]')||document.createElement('div');info.dataset.ratingInfo='';info.style.cssText='font:12px/1.5 Arial,sans-serif;margin-top:12px;letter-spacing:.02em';info.textContent='Оценка клуба: '+format(r.base)+' · Оценок читателей: '+r.count;main.insertAdjacentElement('afterend',info);}
}
function updateArchive(ratings){
 const grid=document.querySelector('.grid');if(!grid)return;
 const cards=[...grid.querySelectorAll('a.book[href]')];
 cards.sort((a,b)=>(ratings[b.getAttribute('href').replace('.html','')]?.score??-1)-(ratings[a.getAttribute('href').replace('.html','')]?.score??-1));
 for(let i=0;i<cards.length;i++){
  const card=cards[i],slug=card.getAttribute('href').replace('.html',''),r=ratings[slug];
  if(r){const el=card.querySelector('.score');if(el)el.innerHTML=format(r.score)+'<small>/10</small>';}
  const rank=card.querySelector('.rank');if(rank)rank.textContent=String(i+1).padStart(2,'0');
  grid.append(card);
 }
}
function updateStats(ratings){
 const values=Object.values(ratings).map(r=>r.score),avg=values.reduce((a,b)=>a+b,0)/values.length;
 const stack=document.querySelectorAll('.stack .tile .n');
 if(stack.length>=3){stack[0].textContent=format(avg);stack[1].textContent=format(Math.max(...values));stack[2].textContent=format(Math.min(...values));}
 const counts=[values.filter(x=>x>=8).length,values.filter(x=>x>=7&&x<8).length,values.filter(x=>x>=6&&x<7).length,values.filter(x=>x<6).length];
 document.querySelectorAll('.scale .row').forEach((row,i)=>{if(i>=4)return;const n=row.querySelector('.value'),fill=row.querySelector('.fill');if(n)n.textContent=counts[i];if(fill)fill.style.width=(counts[i]/values.length*100)+'%';});
 const sorted=Object.values(ratings).sort((a,b)=>b.score-a.score),champs=document.querySelectorAll('.champion .champ');
 [sorted[0],sorted[sorted.length-1]].forEach((r,i)=>{const c=champs[i];if(!c)return;const score=c.querySelector('.score'),name=c.querySelector('h3');if(score)score.textContent=format(r.score)+'/10';if(name)name.textContent='«'+r.title+'»';});
}
function updateShelf(ratings){
 const shelf=document.getElementById('club-top-eight');
 if(!shelf)return;
 const ordered=Object.values(ratings).sort((a,b)=>b.score-a.score);
 const nodes=ordered.slice(0,8).map(book=>{
   const link=document.createElement('a');
   link.className='pbook '+book.spineClass;
   link.href=book.slug+'.html';
   link.title=book.title+' — '+book.author;
   link.setAttribute('aria-label',book.title+' — '+book.author+' (рейтинг '+book.score.toFixed(1).replace('.',',')+' из 10)');
   const title=document.createElement('span');title.className='title';title.textContent=book.title;
   const author=document.createElement('span');author.className='author';author.textContent=book.author;
   link.append(title,author);return link;
 });
 shelf.replaceChildren(...nodes);
}
let request=0;
async function init(){
 const current=++request;
 try{
  const ratings=await load();
  if(current!==request)return;
  updateBookPage(ratings);
  updateArchive(ratings);
  updateStats(ratings);
  updateShelf(ratings);
 }catch(error){console.warn('Не удалось загрузить публичные оценки:',error.message);}
}
document.addEventListener('book-action-saved',init);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
