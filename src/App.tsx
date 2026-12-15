import { useEffect, useMemo, useRef, useState } from 'react'
import * as d3 from 'd3'
import './App.css'

type Filing = { year: number; employer: string; occupation: string; state: string; filings: number; certified: number; positions: number; wage_sum: number; wage_count: number }
type Metric = { name: string; value: number; count: number }
const fmt = d3.format(',')
const money = d3.format('$,.0f')
const total = (rows: Filing[], key: 'filings'|'certified'|'positions'|'wage_sum'|'wage_count') => d3.sum(rows, d => d[key])
const display = (s: string) => s === 'UNKNOWN' ? 'Unknown' : s

function Bars({ data, wage = false, onPick, selected = '' }: { data: Metric[]; wage?: boolean; onPick?: (name: string) => void; selected?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  const [tip, setTip] = useState('')
  useEffect(() => {
    const svg = d3.select(ref.current); svg.selectAll('*').remove()
    const w = 620, left = 220, right = 88, h = Math.max(100, data.length * 34 + 42)
    svg.attr('viewBox', `0 0 ${w} ${h}`)
    const x = d3.scaleLinear().domain([0, d3.max(data,d=>d.value)||1]).nice().range([left,w-right])
    const y = d3.scaleBand().domain(data.map(d=>d.name)).range([10,h-32]).padding(.28)
    svg.append('g').attr('transform',`translate(0,${h-28})`).call(d3.axisBottom(x).ticks(4).tickFormat(v=>wage ? '$'+d3.format('.2s')(+v) : d3.format('~s')(+v))).call(g=>g.select('.domain').remove())
    const rows=svg.selectAll<SVGGElement,Metric>('g.bar').data(data).join('g').attr('class','bar').attr('transform',d=>`translate(0,${y(d.name)})`)
    rows.append('text').attr('x',left-10).attr('y',y.bandwidth()/2).attr('dy','.35em').attr('text-anchor','end').text(d=>d.name.length>29?d.name.slice(0,28)+'…':d.name)
    rows.append('rect').attr('x',left).attr('width',d=>Math.max(0,x(d.value)-left)).attr('height',y.bandwidth()).attr('rx',4).attr('fill',d=>d.name===selected?'#f4ba73':'#56cbb7')
    rows.append('text').attr('x',d=>x(d.value)+6).attr('y',y.bandwidth()/2).attr('dy','.35em').text(d=>wage?money(d.value):fmt(d.value))
    rows.attr('tabindex',0).attr('role',onPick?'button':'img').attr('aria-label',d=>`${d.name}: ${wage?money(d.value):fmt(d.value)}`).style('cursor',onPick?'pointer':'default').on('mouseenter focus',(_,d)=>setTip(`${d.name} • ${wage?money(d.value)+' mean annualized wage; '+fmt(d.count)+' wage records':fmt(d.value)+' filings'}`)).on('mouseleave blur',()=>setTip('')).on('click',(_,d)=>onPick?.(d.name)).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick?.(d.name)}})
  },[data,wage,onPick,selected])
  return <><svg ref={ref} className="chart" aria-label={wage?'Wage comparison':'Filing rankings'}/><div className="detail" aria-live="polite">{tip|| (data.length?'Hover or focus a bar for details.':'No matching records.')}</div></>
}

function Trend({ data, onPick }: { data: Metric[]; onPick: (year: string)=>void }) {
  const ref=useRef<SVGSVGElement>(null); const [tip,setTip]=useState('')
  useEffect(()=>{
    const svg=d3.select(ref.current);svg.selectAll('*').remove();svg.attr('viewBox','0 0 620 280')
    const x=d3.scalePoint().domain(data.map(d=>d.name)).range([70,580]);const y=d3.scaleLinear().domain([0,d3.max(data,d=>d.value)||1]).nice().range([230,20])
    svg.append('g').attr('transform','translate(70,0)').call(d3.axisLeft(y).ticks(5).tickSize(-510).tickFormat(d3.format('~s'))).call(g=>g.select('.domain').remove()).call(g=>g.selectAll('.tick line').attr('stroke','#263b49'))
    svg.append('g').attr('transform','translate(0,230)').call(d3.axisBottom(x)).call(g=>g.select('.domain').remove())
    svg.append('path').datum(data).attr('fill','none').attr('stroke','#56cbb7').attr('stroke-width',3).attr('d',d3.line<Metric>().x(d=>x(d.name)!).y(d=>y(d.value)))
    svg.selectAll('circle').data(data).join('circle').attr('cx',d=>x(d.name)!).attr('cy',d=>y(d.value)).attr('r',6).attr('fill','#56cbb7').attr('stroke','#10212d').attr('stroke-width',2).attr('tabindex',0).attr('role','button').attr('aria-label',d=>`Q4 ${d.name}: ${fmt(d.value)} filings`).style('cursor','pointer').on('mouseenter focus',(_,d)=>setTip(`Q4 FY${d.name}: ${fmt(d.value)} filings`)).on('mouseleave blur',()=>setTip('')).on('click',(_,d)=>onPick(d.name)).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick(d.name)}})
  },[data,onPick])
  return <><svg ref={ref} className="chart" aria-label="Q4 filing trends"/><div className="detail" aria-live="polite">{tip||'Select a point to filter the dashboard by year.'}</div></>
}

function App(){
  const [rows,setRows]=useState<Filing[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('')
  const [year,setYear]=useState('All'),[state,setState]=useState('All'),[occupation,setOccupation]=useState('All'),[search,setSearch]=useState(''),[employer,setEmployer]=useState(''),[sort,setSort]=useState('high')
  useEffect(()=>{let active=true;d3.csv(`${import.meta.env.BASE_URL}data/filings.csv`,d=>({year:+d.year,employer:d.employer,occupation:d.occupation,state:d.state,filings:+d.filings,certified:+d.certified,positions:+d.positions,wage_sum:+d.wage_sum,wage_count:+d.wage_count})).then(d=>{if(active){if(!d.length||!Number.isFinite(d[0].filings))throw new Error('Invalid or empty filings.csv');setRows(d);setLoading(false)}}).catch(e=>{if(active){setError(String(e));setLoading(false)}});return()=>{active=false}},[])
  const years=useMemo(()=>Array.from(new Set(rows.map(d=>d.year))).sort(),[rows])
  const states=useMemo(()=>Array.from(new Set(rows.map(d=>d.state))).sort(),[rows])
  const occupations=useMemo(()=>Array.from(new Set(rows.map(d=>d.occupation))).sort(),[rows])
  const base=useMemo(()=>rows.filter(d=>(state==='All'||d.state===state)&&(occupation==='All'||d.occupation===occupation)&&d.employer.includes(search.trim().toUpperCase())),[rows,state,occupation,search])
  const scoped=useMemo(()=>base.filter(d=>!employer||d.employer===employer),[base,employer])
  const filtered=useMemo(()=>scoped.filter(d=>year==='All'||d.year===+year),[scoped,year])
  const ranking=useMemo(()=>{
    const r=base.filter(d=>year==='All'||d.year===+year)
    return Array.from(d3.rollup(r,v=>total(v,'filings'),d=>d.employer),([name,value])=>({name,value,count:value})).sort((a,b)=>sort==='high'?b.value-a.value:a.value-b.value).slice(0,10)
  },[base,year,sort])
  const geographic=useMemo(()=>Array.from(d3.rollup(filtered,v=>total(v,'filings'),d=>d.state),([name,value])=>({name,value,count:value})).sort((a,b)=>b.value-a.value).slice(0,10),[filtered])
  const trend=useMemo(()=>{const counts=d3.rollup(scoped,v=>total(v,'filings'),d=>d.year);return years.map(y=>({name:String(y),value:counts.get(y)||0,count:0}))},[scoped,years])
  const wages=useMemo(()=>Array.from(d3.rollup(filtered,v=>({sum:total(v,'wage_sum'),count:total(v,'wage_count')}),d=>d.occupation),([name,v])=>({name,value:v.count?v.sum/v.count:0,count:v.count})).filter(d=>d.count>=10).sort((a,b)=>b.value-a.value).slice(0,8),[filtered])
  const stats=useMemo(()=>({filings:total(filtered,'filings'),companies:new Set(filtered.map(d=>d.employer)).size,positions:total(filtered,'positions'),wages:total(filtered,'wage_count'),wageSum:total(filtered,'wage_sum')}),[filtered])
  const reset=()=>{setYear('All');setState('All');setOccupation('All');setSearch('');setEmployer('');setSort('high')}
  return <main><header><div className="brand"><span className="logo">V</span><div>VisaLens<small>EMPLOYMENT INTELLIGENCE</small></div></div><span className="period">Q4 FY2022–2026</span></header><section className="hero"><p className="eyebrow">U.S. LABOR CONDITION APPLICATIONS</p><h1>See where opportunity<br/>takes shape.</h1><p>Explore historical H-1B labor condition application activity across employers, occupations and U.S. worksites.</p></section>
  {loading?<div className="panel">Loading government records…</div>:error?<div className="panel">Unable to load data: {error}. Check public/data/filings.csv.</div>:<><section className="filters"><label>Employer search<input placeholder="e.g. GOOGLE" value={search} onChange={e=>{setSearch(e.target.value);setEmployer('')}}/></label><label>Fiscal year<select value={year} onChange={e=>setYear(e.target.value)}><option value="All">All Q4 periods</option>{years.map(y=><option key={y}>{y}</option>)}</select></label><label>First worksite state<select value={state} onChange={e=>setState(e.target.value)}><option>All</option>{states.map(s=><option key={s}>{s}</option>)}</select></label><label>Occupation<select value={occupation} onChange={e=>setOccupation(e.target.value)}><option>All</option>{occupations.map(o=><option key={o}>{o}</option>)}</select></label><button onClick={reset}>Reset filters</button></section>
  {employer&&<div className="selection">Selected employer: {display(employer)} <button onClick={()=>setEmployer('')}>Clear selection ×</button></div>}
  <section className="stats">{[['LCA records',fmt(stats.filings)],['Employer names',fmt(stats.companies)],['Requested positions',fmt(stats.positions)],['Mean annualized wage',stats.wages?money(stats.wageSum/stats.wages):'—']].map(([label,value])=><article key={label} className="stat"><span>{label}</span><strong>{value}</strong></article>)}</section>
  <section className="grid"><article className="panel"><div className="panelhead"><div><h2>Employer rankings</h2><p>Select a bar to explore an employer.</p></div><select aria-label="Sort employers" value={sort} onChange={e=>setSort(e.target.value)}><option value="high">Most filings</option><option value="low">Fewest filings</option></select></div><Bars data={ranking} selected={employer} onPick={n=>setEmployer(old=>old===n?'':n)}/></article><article className="panel"><h2>Historical activity</h2><p>Comparable July–September periods; ignores year filter.</p><Trend data={trend} onPick={setYear}/></article><article className="panel"><h2>Where applications are concentrated</h2><p>Top 10 first-worksite states by filing count.</p><Bars data={geographic} onPick={setState} selected={state}/></article><article className="panel"><h2>Wage by occupation</h2><p>Highest means of annualized wage lower bounds; minimum 10 valid full-time records.</p><Bars data={wages} wage onPick={setOccupation} selected={occupation}/></article></section></>}
  <footer><strong>About the data</strong><p>Source: <a href="https://www.dol.gov/agencies/eta/foreign-labor/performance" target="_blank" rel="noreferrer">U.S. Department of Labor, OFLC LCA disclosure data</a>. Q4 decision records only (July–September, FY2022–2026). Includes all H-1B case statuses. Application records are not visa approvals or actual hires and do not establish current sponsorship or CPT eligibility. Employer names are normalized, not verified corporate identities. Location represents first worksite only. Wage estimates use reported lower bounds for full-time records, annualized using standard pay intervals (hourly × 2,080); not actual earnings. Means are weighted by valid application records, not worker positions. Annualized wages outside $15,000–$1,000,000 are excluded from wage calculations to reduce the influence of potential reporting errors. These records remain included in application counts.</p></footer></main>
}
export default App
