'use client';

import {useState} from 'react';
import Link from 'next/link';
import {ArrowLeft, ChevronDown, Search} from 'lucide-react';
import {workspaceHref, isWorkspaceId} from './workspace-catalog';
import {AiIcon, AiMark} from './synapse-ai-icons';
import {
 aiGroups, aiHome, aiGroupHref, aiCategoryHref, aiCategoryCount, aiToolCount,
 type AiSelection, type AiCategory,
} from './synapse-ai-catalog';
import styles from './synapse-ai-center.module.css';

export function AiNavigation({selection}: {selection?: AiSelection}) {
 return <div className={styles.navigation}>
  <h2><Link href={aiHome} title="SYNAPSE AI"
   aria-current={selection && !selection.group ? 'page' : undefined}><AiMark/><span dir="ltr">SYNAPSE AI</span></Link></h2>
  {aiGroups.map(group => {
   const expanded = selection?.group?.id === group.id;
   const submenuId = 'ai-nav-' + group.id;
   return <div key={group.id} data-accent={group.id}>
    <Link href={expanded && !selection?.category ? aiHome : aiGroupHref(group.id)}
     title={group.title} aria-expanded={expanded} aria-controls={submenuId}
     aria-current={expanded && !selection?.category ? 'page' : undefined}>
     <span className={styles.icon}><AiIcon kind="group" id={group.id}/></span>
     <span>{group.title}</span><ChevronDown size={16} className={styles.chevron} aria-hidden="true"/>
    </Link>
    <div id={submenuId} hidden={!expanded} className={styles.submenu}>
     {group.categories.map(category => <Link key={category.id} href={aiCategoryHref(category.id)}
      title={category.title} aria-current={selection?.category?.id === category.id ? 'page' : undefined}>
      <span className={styles.icon}><AiIcon kind="category" id={category.id}/></span><span>{category.title}</span>
     </Link>)}
    </div>
   </div>;
  })}
 </div>;
}

function CategoryCard({category}: {category: AiCategory}) {
 return <Link className={styles.categoryCard} href={aiCategoryHref(category.id)}
  title={category.english + ' · ' + category.title}>
  <span className={styles.cardTitle}>
   <span className={styles.icon}><AiIcon kind="category" id={category.id}/></span>
   <span className={styles.english} lang="en" dir="ltr">{category.english}</span>
   <strong dir="rtl">{category.title}</strong>
  </span>
  <span className={styles.cardFooter}>{category.tools.length.toLocaleString('fa-IR')} ابزار <ArrowLeft size={17} aria-hidden="true"/></span>
 </Link>;
}

function normalize(input: string) {
 return input.normalize('NFKC').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

function AiSearch({selection}: {selection: AiSelection}) {
 const [query, setQuery] = useState('');
 const terms = normalize(query).split(' ').filter(Boolean);
 const matches = (value: string) => {
  const searchable = normalize(value);
  return terms.every(term => searchable.includes(term));
 };
 const results = terms.length ? aiGroups.flatMap(group => {
  const categories = group.categories.flatMap(category => {
   const categoryText = [group.title, category.title, category.english].join(' ');
   const tools = category.tools.flatMap((tool, index) =>
    matches([categoryText,tool.name,tool.description,tool.keywords].join(' '))
     ? [{href:aiCategoryHref(category.id,tool.id), label:tool.name, context:category.title,
         icon:<AiIcon kind="tool" id={category.id} index={index}/>}] : []);
   return matches(categoryText) ? [
    {href:aiCategoryHref(category.id),label:category.title,context:group.title,
     icon:<AiIcon kind="category" id={category.id}/>}, ...tools,
   ] : tools;
  });
  return matches(group.title) ? [
   {href:aiGroupHref(group.id),label:group.title,context:'SYNAPSE AI',
    icon:<AiIcon kind="group" id={group.id}/>}, ...categories,
  ] : categories;
 }) : [];
 return <section className={styles.search}>
  <label><Search size={20} aria-hidden="true"/>
   <input type="search" value={query} onChange={event => setQuery(event.target.value)}
    placeholder="جست‌وجوی ابزار، دسته یا نام تکنیک" aria-label="جست‌وجوی سراسری SYNAPSE AI"
    aria-controls="synapse-ai-results"/>
  </label>
  <div id="synapse-ai-results">
   {terms.length > 0 && <>
    <p role="status">{results.length ? results.length.toLocaleString('fa-IR') + ' نتیجه' : 'نتیجه‌ای یافت نشد.'}</p>
    <ul className={styles.results}>{results.map(result => <li key={result.href}>
     <Link href={result.href} onClick={() => setQuery('')} aria-current={
      result.href === (selection.category ? aiCategoryHref(selection.category.id) : selection.group ? aiGroupHref(selection.group.id) : aiHome)
       ? 'page' : undefined}>
      {result.icon}<span dir="auto">{result.label}</span><small>{result.context}</small>
     </Link>
    </li>)}</ul>
   </>}
  </div>
 </section>;
}

export function AiCenter({selection}: {selection: AiSelection}) {
 const {group, category} = selection;
 return <section className={styles.center} data-accent={group?.id} dir="rtl">
  {group && <nav aria-label="مسیر صفحه" className={styles.breadcrumb}>
   <Link href={aiHome}>SYNAPSE AI</Link><span aria-hidden="true">/</span>
   {category ? <><Link href={aiGroupHref(group.id)}>{group.title}</Link><span aria-hidden="true">/</span>
    <span aria-current="page">{category.title}</span></> : <span aria-current="page">{group.title}</span>}
  </nav>}
  <header className={styles.banner}>
   <span className={styles.bannerIcon}>{category ? <AiIcon kind="category" id={category.id}/>
    : group ? <AiIcon kind="group" id={group.id}/> : <AiMark/>}</span>
   <div><h1>{category?.title ?? group?.title ?? 'SYNAPSE AI'}</h1>
    {category ? <p lang="en" dir="ltr">{category.english}</p> : !group && <>
     <p lang="en" dir="ltr">Scientific Intelligence &amp; Research Tools</p>
     <p>مرکز جامع ابزارهای هوشمند علمی و پژوهشی</p>
    </>}
   </div>
  </header>
  {!group && <div className={styles.metrics}>
   <span>{aiGroups.length.toLocaleString('fa-IR')} گروه اصلی</span>
   <span>{aiCategoryCount.toLocaleString('fa-IR')} دستهٔ تخصصی</span>
   <span>{aiToolCount.toLocaleString('fa-IR')} ابزار</span>
  </div>}
  <AiSearch selection={selection}/>
  {category ? <>
   {isWorkspaceId(category.legacy ?? undefined) && category.legacy && <Link className={styles.legacy}
    href={workspaceHref(category.legacy as Parameters<typeof workspaceHref>[0])}>{category.title} — امکانات موجود <ArrowLeft size={16} aria-hidden="true"/></Link>}
   <div className={styles.toolGrid}>
    {category.tools.map((tool,index) => <article id={'tool-' + tool.id} className={styles.toolCard} key={tool.id}>
     <div className={styles.cardTitle}>
      <span className={styles.icon}><AiIcon kind="tool" id={category.id} index={index}/></span>
      <h2 lang="en" dir="ltr" title={tool.name}>{tool.name}</h2>
     </div>
     <p>{tool.description}</p>
     <small>{tool.status === 'catalog' ? 'معرفی ابزار' : ''}</small>
    </article>)}
   </div>
  </> : (group ? [group] : aiGroups).map(item => <section key={item.id} data-accent={item.id} className={styles.group}>
   {!group && <h2>{item.title}</h2>}
   <div className={styles.categoryGrid}>{item.categories.map(category => <CategoryCard key={category.id} category={category}/>)}</div>
  </section>)}
 </section>;
}
