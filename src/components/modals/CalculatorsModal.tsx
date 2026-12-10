'use client';
import { useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { useAtlas } from '@/lib/store';
import { emi, acquisitionCost, grossYield, netYield, appreciationScenarios, holdingReturn } from '@/lib/shared/calc';
import { inr } from '@/lib/shared/vocab';
import { Modal, Field, Input, Callout, cx } from '../ui';
import { AreaConverter } from '../panels/LandPanel';

const TABS = ['EMI', 'Acquisition cost', 'Rental yield', 'Appreciation & returns', 'Area & rate'] as const;
function N({ label, v, set, step, hint }: { label: string; v: number; set: (n: number) => void; step?: number; hint?: string }) {
  return <Field label={label} hint={hint}><Input type="number" step={step ?? 'any'} value={Number.isFinite(v) ? v : ''} onChange={(e) => set(Number(e.target.value))} /></Field>;
}
function Out({ k, v, big }: { k: string; v: string; big?: boolean }) { return <div className="flex justify-between border-b border-white/[0.05] py-1.5"><span className="text-ink-400">{k}</span><span className={cx('font-mono', big ? 'text-lg text-emerald-300' : 'text-white')} data-testid={`out-${k}`}>{v}</span></div>; }

export default function CalculatorsModal() {
  const { calcOpen, set } = useAtlas();
  const [tab, setTab] = useState<(typeof TABS)[number]>('EMI');
  const [loan, setLoan] = useState(7500000); const [rate, setRate] = useState(8.5); const [years, setYears] = useState(20);
  const [base, setBase] = useState(10000000); const [stamp, setStamp] = useState(4.9); const [reg, setReg] = useState(1); const [gst, setGst] = useState(5); const [other, setOther] = useState(300000); const [brok, setBrok] = useState(0);
  const [rent, setRent] = useState(30000); const [exp, setExp] = useState(40000); const [vac, setVac] = useState(8);
  const [rates, setRates] = useState('3,6,9'); const [hold, setHold] = useState(10); const [sellCost, setSellCost] = useState(2);
  const e = emi(loan, rate, years * 12);
  const acq = acquisitionCost({ basePrice: base, stampDutyPct: stamp, registrationPct: reg, gstPct: gst, otherCharges: other, brokeragePct: brok });
  const scen = appreciationScenarios(acq.total, hold, rates.split(',').map(Number).filter(Number.isFinite).slice(0, 4));
  const chart = Array.from({ length: hold + 1 }, (_, y) => Object.fromEntries([['year', y], ...scen.map((s) => [`${s.ratePct}%`, Math.round(s.series[y].value)])]));
  return (
    <Modal open={calcOpen} onClose={() => set({ calcOpen: false })} title="Investment calculators" wide>
      <div className="mb-4 flex flex-wrap gap-1">{TABS.map((t) => <button key={t} onClick={() => setTab(t)} className={cx('rounded-md px-3 py-1.5 text-[12.5px]', tab === t ? 'bg-white/10 text-white' : 'text-ink-400 hover:text-white')}>{t}</button>)}</div>
      <Callout tone="warn">Calculators use only the amounts you enter. Results are transparent scenarios, not forecasts or guaranteed returns. Stamp duty, GST and registration defaults are placeholders — check current Gujarat rates for your transaction.</Callout>
      <div className="mt-4 grid gap-6 text-[13px] md:grid-cols-2">
        {tab === 'EMI' && <><div className="space-y-3"><N label="Loan amount ₹" v={loan} set={setLoan} /><N label="Interest rate % p.a." v={rate} set={setRate} step={0.05} /><N label="Tenure (years)" v={years} set={setYears} /></div>
          <div><Out k="Monthly EMI" v={inr(e.emi, { compact: false })} big /><Out k="Total interest" v={inr(e.totalInterest)} /><Out k="Total payment" v={inr(e.totalPayment)} /></div></>}
        {tab === 'Acquisition cost' && <><div className="grid grid-cols-2 gap-3"><div className="col-span-2"><N label="Agreement value ₹" v={base} set={setBase} /></div><N label="Stamp duty %" v={stamp} set={setStamp} step={0.1} /><N label="Registration %" v={reg} set={setReg} step={0.1} /><N label="GST %" v={gst} set={setGst} step={0.5} hint="Under-construction only" /><N label="Brokerage %" v={brok} set={setBrok} step={0.25} /><div className="col-span-2"><N label="Other charges ₹ (maintenance deposit, legal, parking…)" v={other} set={setOther} /></div></div>
          <div><Out k="Stamp duty" v={inr(acq.stamp)} /><Out k="Registration" v={inr(acq.reg)} /><Out k="GST" v={inr(acq.gst)} /><Out k="Brokerage" v={inr(acq.brokerage)} /><Out k="Other" v={inr(acq.other)} /><Out k="Total acquisition cost" v={inr(acq.total)} big /></div></>}
        {tab === 'Rental yield' && <><div className="space-y-3"><N label="Total cost ₹ (from acquisition tab)" v={acq.total} set={(n) => setBase(n)} /><N label="Monthly rent ₹" v={rent} set={setRent} /><N label="Annual expenses ₹ (maintenance, tax, repairs)" v={exp} set={setExp} /><N label="Vacancy %" v={vac} set={setVac} /></div>
          <div><Out k="Gross yield" v={`${grossYield(rent * 12, acq.total).toFixed(2)}%`} big /><Out k="Net yield" v={`${netYield(rent * 12, exp, vac, acq.total).toFixed(2)}%`} /><Out k="Annual rent" v={inr(rent * 12)} /></div></>}
        {tab === 'Appreciation & returns' && <><div className="space-y-3"><N label="Starting value ₹ (total cost)" v={acq.total} set={(n) => setBase(n)} /><Field label="Annual appreciation scenarios % (comma-separated)"><Input value={rates} onChange={(e) => setRates(e.target.value)} /></Field><N label="Holding period (years)" v={hold} set={setHold} /><N label="Selling costs %" v={sellCost} set={setSellCost} /></div>
          <div className="space-y-2"><div className="h-48"><ResponsiveContainer><LineChart data={chart}><CartesianGrid stroke="rgba(255,255,255,.05)" /><XAxis dataKey="year" stroke="#5d6b80" fontSize={10} /><YAxis stroke="#5d6b80" fontSize={10} tickFormatter={(v) => `${(v / 1e7).toFixed(1)}Cr`} width={44} /><Tooltip formatter={(v: any) => inr(v)} contentStyle={{ background: '#0b0f15', border: '1px solid #263244', fontSize: 11 }} /><Legend wrapperStyle={{ fontSize: 10 }} />{scen.map((s, i) => <Line key={s.ratePct} dataKey={`${s.ratePct}%`} stroke={['#22d3ee', '#34d399', '#f59e0b', '#a78bfa'][i]} dot={false} />)}</LineChart></ResponsiveContainer></div>
            {scen.map((s) => { const r = holdingReturn(acq.total, s.series.at(-1)!.value, (rent * 12 * (1 - vac / 100) - exp) * hold, sellCost, hold); return <Out key={s.ratePct} k={`${s.ratePct}%/yr → ROI incl. net rent`} v={`${r.roiPct.toFixed(0)}% · CAGR ${r.cagrPct.toFixed(1)}%`} />; })}</div></>}
        {tab === 'Area & rate' && <div className="md:col-span-2"><AreaConverter /></div>}
      </div>
    </Modal>
  );
}
