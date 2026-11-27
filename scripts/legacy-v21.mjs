// DEV ONLY: verbatim copy of the v2.1 calc() (App.jsx @ 566e549) used to record
// "legacy" outputs in reference fixtures for comparison. Not part of the app.
import { THERMAL_MODELS } from '../src/engine/data/thermalModels.js';
import { BATTERY_TYPES } from '../src/engine/data/batteryTypes.js';
import { PV_TYPES } from '../src/engine/data/pvTypes.js';
import { TRACKING } from '../src/engine/data/tracking.js';
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const C = { solar:'', battery:'', diesel:'', load:'' };
const CURVE_LOADS = [20, 40, 60, 80, 100];
function interpSFC(curve, loadPct) {
  const pct = Math.max(20, Math.min(100, loadPct * 100));
  if (pct <= 20) return curve[0];
  if (pct >= 100) return curve[4];
  const idx = Math.floor((pct - 20) / 20);
  const lo = CURVE_LOADS[idx], hi = CURVE_LOADS[idx + 1];
  const t = (pct - lo) / (hi - lo);
  return curve[idx] + (curve[idx + 1] - curve[idx]) * t;
}
const getSolar = (m, lat) => {
    const p=[7.4,6.6,5.9,4.8,3.9,3.6,3.8,4.6,5.7,6.8,7.5,7.7];
    const d=[5.8,5.5,5.9,6.3,6.0,5.8,6.2,6.8,7.2,7.2,6.8,6.1];
    const a=[7.2,6.8,6.5,5.8,5.0,4.5,5.0,5.8,6.8,7.5,7.6,7.5];
    if (Math.abs(lat+31.95)<1) return p[m];
    if (Math.abs(lat+12.46)<2) return d[m];
    if (Math.abs(lat+23.70)<2) return a[m];
    const b=[5.5,6,5.5,4.5,3.5,3,3.2,4,5,6,6.5,6];
    return b[lat<0?m:(m+6)%12]*(1-Math.abs(lat)/90*0.4);
};

/** Map a v3 config onto the v2.1 state variables and run the old calc. */
export function legacyCalc(cfg) {
  const loads = cfg.load.profile24, loadScale = cfg.load.loadScale, renewable = cfg.targets.renewablePct;
  const location = cfg.site, pvType = cfg.pv.typeIndex, tracking = cfg.pv.trackingIndex, battType = cfg.battery.typeIndex;
  const thermalModel = cfg.thermal.modelIndex, thermalOverrides = cfg.thermal.overrides;
  const costs = { pv: cfg.costs.pv, batt: cfg.costs.batt, diesel: cfg.costs.diesel, fuel: cfg.costs.fuel, bos: cfg.costs.bosPct, epc: cfg.costs.epcPct, land: cfg.costs.land };
  const opex = { ...cfg.opex, insurance: cfg.opex.insurancePct };
  const finance = { fuelEsc: cfg.finance.fuelEscPct, discount: cfg.finance.discountPct, projectLife: cfg.finance.projectLifeYr, inflationRate: cfg.finance.inflationPct };
  const adv = { pr: 0.82, hours: cfg.battery.hours, crate: cfg.battery.cRate, renewDays: cfg.targets.renewDays, dfStart: cfg.targets.dfStart, dfEnd: cfg.targets.dfEnd,
    minPV: cfg.pv.minKWp, maxPV: cfg.pv.maxKWp, minBatt: cfg.battery.minKWh, maxBatt: cfg.battery.maxKWh, maxPow: cfg.battery.maxKW,
    dieselSize: cfg.thermal.setSizeKW, dieselQty: cfg.thermal.qty, autoSize: cfg.thermal.autoSize, battChargeSrc: cfg.battery.chargeSource,
    dcacRatio: cfg.pv.dcacRatio, spinningResvPct: cfg.thermal.spinningReservePct, battReplacementYear: cfg.battery.calendarLifeYr };
      const w=[];
      const dS = { ...THERMAL_MODELS[thermalModel], ...thermalOverrides };
      const sL=loads.map(l=>l*loadScale);
      const avg=sL.reduce((a,b)=>a+b)/24;
      if(avg<=0) throw new Error('Invalid loads');
      const peak=Math.max(...sL), minLoad=Math.min(...sL);
      const lf=avg/peak, annual=avg*8760, renew=annual*renewable/100;
      const tF=TRACKING[tracking].factor, pvS=PV_TYPES[pvType], bS=BATTERY_TYPES[battType];
      const ePR=adv.pr*tF;
      const avgSol=Array.from({length:12},(_,i)=>getSolar(i,location.lat)).reduce((a,b)=>a+b)/12;
      const yldPerKWp=avgSol*365*ePR;
      let pv=renew/yldPerKWp, dfLoad=0;
      if(adv.renewDays>0){for(let h=adv.dfStart;h<adv.dfEnd;h++)dfLoad+=sL[h%24];pv+=dfLoad*adv.renewDays*1.3/yldPerKWp;w.push('Sized for '+adv.renewDays+' thermal-free days');}
      let batt=avg*adv.hours/bS.dod;
      if(adv.renewDays>0) batt=Math.max(batt,dfLoad/((adv.dfEnd-adv.dfStart)||1)*6/bS.dod);
      let pow=Math.min(batt*adv.crate,peak*(1+adv.spinningResvPct/100));
      pv=Math.max(adv.minPV,Math.min(adv.maxPV,pv));
      const pvInv=Math.round(pv/adv.dcacRatio);
      batt=Math.max(adv.minBatt,Math.min(adv.maxBatt,batt)); pow=Math.max(0,Math.min(adv.maxPow,pow));
      let dCap,dQty;
      if(adv.autoSize){dCap=peak*1.2;dQty=1;}
      else{dQty=Math.max(1,adv.dieselQty);dCap=adv.dieselSize*dQty;if(dCap<peak)w.push('Thermal capacity ('+Math.round(dCap)+'kW) < peak ('+Math.round(peak)+'kW)');}
      let dEn=annual-renew;
      if(adv.renewDays>0) dEn=Math.max(0,dEn-dfLoad*adv.renewDays*0.8);
      const dlf=dCap>0?dEn/8760/dCap:0;
      // Interpolate SFC from 5-point curve at operating load factor
      const sfcEff = parseFloat(interpSFC(thermalOverrides.sfcCurve, Math.max(0.2, dlf)).toFixed(4));
      const fuel=dEn*sfcEff;
      if(dlf<0.3&&renewable>70) w.push('Low thermal load factor: '+(dlf*100).toFixed(0)+'%');
      if(dS.fuelType==='Natural Gas') w.push('Natural gas SFC in m³/kWh — update fuel price to $/m³');
      if(dS.fuelType==='LPG') w.push('LPG pricing typically $0.80–$1.20/L delivered remote AU');
      const pvCost=pv*costs.pv, battCost=batt*costs.batt, dCostC=dCap*costs.diesel;
      const bosCost=(pvCost+battCost)*costs.bos/100, epcCost=(pvCost+battCost+dCostC+bosCost)*costs.epc/100;
      const hCap=pvCost+battCost+dCostC+bosCost+epcCost+costs.land, dCap2=peak*1.2*costs.diesel*1.1;
      const projLife=finance.projectLife, bRY=adv.battReplacementYear;
      let hNPV=-hCap,dNPV=-dCap2,cumH=hCap,cumD=dCap2;
      const cf=[{year:0,hybridCumulative:-hCap,dieselCumulative:-dCap2,savings:0}];
      const dOMr=opex.dieselOMauto?dS.maintCost:opex.dieselOM;
      const fSO=(opex.siteManagement||0)+(opex.networkFees||0)+(opex.spares||0)+(opex.envCompliance||0)+(opex.waterChem||0)+(opex.remoteMonitoring||0);
      const insCost=hCap*opex.insurance/100;
      for(let y=1;y<=projLife;y++){
        const d=Math.pow(1+finance.discount/100,-y),fe=Math.pow(1+finance.fuelEsc/100,y-1),inf=Math.pow(1+finance.inflationRate/100,y-1);
        const pvOM=pv*opex.pvOM*inf,battOM=batt*opex.battOM*inf,dOM=dCap*dOMr*inf;
        const insOM=insCost*inf,siteOM=fSO*inf,fuelH=fuel*costs.fuel*fe;
        const hO=pvOM+battOM+dOM+fuelH+insOM+siteOM;
        const dFuel=annual*sfcEff*costs.fuel*fe,dMaint=peak*1.2*dS.maintCost*1.5*inf,dInsOM=dCap2*opex.insurance/100*inf;
        const dO=dMaint+dFuel+dInsOM;
        let hY=hO; if(y===bRY){const rc=batt*costs.batt*0.7;hY+=rc;hNPV-=rc*d;}
        hNPV-=hO*d;dNPV-=dO*d;cumH+=hY;cumD+=dO;
        cf.push({year:y,hybridCumulative:-cumH,dieselCumulative:-cumD,savings:cumD-cumH,hybridAnnual:hY,dieselAnnual:dO});
      }
      const mon=Array.from({length:12},(_,i)=>{
        const s=getSolar(i,location.lat)*pv*30*ePR,l=avg*24*30,dg=Math.max(0,l-s),fm=dg*sfcEff;
        return{month:MONTHS[i],solar:Math.round(s),diesel:Math.round(dg),load:Math.round(l),solarHours:getSolar(i,location.lat).toFixed(1),fuelLitres:Math.round(fm),fuelCost:Math.round(fm*costs.fuel),renewFraction:Math.round((s/l)*100)};
      });
      const seasons=['Summer','Autumn','Winter','Spring'].map((name,idx)=>{
        const m=[0,3,6,9][idx],sh=getSolar(m,location.lat),minSOC=batt*(1-bS.dod),maxSOC=batt;
        let battSOC=minSOC,dayData=[];
        for(let day=0;day<3;day++){dayData=[];for(let h=0;h<24;h++){
          const sBefore=battSOC,sgDC=h>=6&&h<=18?pv*(sh*Math.PI/24)*Math.sin(((h-6)/12)*Math.PI)*ePR:0;
          const sg=Math.min(sgDC,pvInv);let bc=0,bd=0,dg=0,curt=0;
          const avail=Math.max(0,battSOC-minSOC),space=Math.max(0,maxSOC-battSOC),net=sg-sL[h];
          if(net>0){if(adv.battChargeSrc==='pv'||adv.battChargeSrc==='both'){const ci=Math.min(net,pow,space/bS.efficiency);bc=ci*bS.efficiency;battSOC+=bc;curt=Math.max(0,net-ci);}else{curt=net;}}
          else if(net<0){const def=-net;if(avail>1){bd=Math.min(def,pow,avail);battSOC-=bd;}const still=def-bd;if(still>0.1)dg=still;}
          dayData.push({hour:h,load:Math.round(sL[h]),solar:Math.round(Math.max(0,sg)),battDischarge:Math.round(bd),diesel:Math.round(dg),curtailed:Math.round(curt),soc:Math.round((sBefore/batt)*100)});
        }}
        const hourly=dayData,ts=hourly.reduce((a,h)=>a+h.solar,0),td=hourly.reduce((a,h)=>a+h.diesel,0),tl=hourly.reduce((a,h)=>a+h.load,0),tc=hourly.reduce((a,h)=>a+h.curtailed,0);
        return{name,data:hourly,totalSolar:ts,totalDiesel:td,totalLoad:tl,totalCurtailed:tc,renewFraction:Math.round(ts/tl*100)};
      });
      const co2Factor = dS.co2Factor;
      const co2D=annual*sfcEff*co2Factor/1000,co2H=dEn*sfcEff*co2Factor/1000,co2S=co2D-co2H;
      const sensFuel=[1.2,1.5,1.85,2.2,2.6,3.0].map(fp=>{
        let sH=hCap,sD=dCap2;
        for(let y=1;y<=projLife;y++){const fe=Math.pow(1+finance.fuelEsc/100,y-1),inf=Math.pow(1+finance.inflationRate/100,y-1);sH+=(pv*opex.pvOM+batt*opex.battOM+dCap*dOMr+insCost+fSO)*inf+fuel*fp*fe;sD+=(peak*1.2*dS.maintCost*1.5+dCap2*opex.insurance/100)*inf+annual*sfcEff*fp*fe;if(y===bRY)sH+=batt*costs.batt*0.7;}
        return{fuelPrice:'$'+fp.toFixed(2),hybridLCOE:(sH/(annual*projLife)).toFixed(3),dieselLCOE:(sD/(annual*projLife)).toFixed(3),savings:Math.round((sD-sH)/1000)};
      });
      const sensRenew=[30,50,70,85,95].map(rp=>{const rE=annual*rp/100,rPv=rE/yldPerKWp,rBatt=avg*(rp>80?6:4)/bS.dod;return{renewPct:rp+'%',capex:Math.round((rPv*costs.pv+rBatt*costs.batt+dCap*costs.diesel)/1000),pvSize:Math.round(rPv),battSize:Math.round(rBatt)};});
      
      const y1pvOM=pv*opex.pvOM,y1bOM=batt*opex.battOM,y1dOM=dCap*dOMr,y1Fuel=fuel*costs.fuel,y1Ins=insCost,y1Site=fSO;
      const y1HO=y1pvOM+y1bOM+y1dOM+y1Fuel+y1Ins+y1Site,y1DF=annual*sfcEff*costs.fuel,y1DM=peak*1.2*dS.maintCost*1.5,y1DI=dCap2*opex.insurance/100,y1DO=y1DF+y1DM+y1DI;
      const capexBreakdown=[{name:'Solar PV',value:Math.round(pvCost),fill:C.solar},{name:'Battery',value:Math.round(battCost),fill:C.battery},{name:'Thermal',value:Math.round(dCostC),fill:C.diesel},{name:'BOS',value:Math.round(bosCost),fill:'#8b5cf6'},{name:'EPC',value:Math.round(epcCost),fill:'#10b981'}].filter(d=>d.value>0);
      return ({
        pv:Math.round(pv),pvInverter:pvInv,dcacRatio:adv.dcacRatio,batt:Math.round(batt),pow:Math.round(pow),diesel:Math.round(dCap),dSize:adv.autoSize?Math.round(dCap):adv.dieselSize,dQty,
        thermalModelName: dS.name, thermalFuelType: dS.fuelType, thermalFuelUnit: dS.fuelUnit,
        annual:Math.round(annual),renew:Math.round(renew),dEn:Math.round(dEn),hCap:Math.round(hCap),dCap2:Math.round(dCap2),pvCost:Math.round(pvCost),battCost:Math.round(battCost),dCostC:Math.round(dCostC),bosCost:Math.round(bosCost),epcCost:Math.round(epcCost),
        hOpex:Math.round((cumH-hCap)/projLife),dOpex:Math.round((cumD-dCap2)/projLife),savings:Math.round((cumD-cumH)/projLife),npv:Math.round(dNPV-hNPV),
        payback:((hCap-dCap2)/((cumD-cumH)/projLife)).toFixed(1),lcoeH:(cumH/(annual*projLife)).toFixed(3),lcoeD:(cumD/(annual*projLife)).toFixed(3),
        mon,cf,seasons,capexBreakdown,avg:Math.round(avg),peak:Math.round(peak),minLoad:Math.round(minLoad),loadFactor:(lf*100).toFixed(1),
        fuel:Math.round(fuel),co2S:Math.round(co2S),co2D:Math.round(co2D),co2H:Math.round(co2H),treesEquiv:Math.round(co2S*1000/22),lf:(dlf*100).toFixed(1),
        dieselRunHrs:Math.round(dEn/(dCap*dlf||1)),dieselFuelAnn:Math.round(fuel),dieselOnlyFuelAnn:Math.round(annual*sfcEff),
        sensFuel,sensRenew,effectivePR:(ePR*100).toFixed(1),sfcEff:sfcEff.toFixed(3),
        pvToLoad:(pv/peak).toFixed(1),battHoursActual:(batt/avg).toFixed(1),pvCF:((pv>0?renew/pv/8760:0)*100).toFixed(1),
        y1pvOM:Math.round(y1pvOM),y1bOM:Math.round(y1bOM),y1dOM:Math.round(y1dOM),y1Fuel:Math.round(y1Fuel),y1Ins:Math.round(y1Ins),y1Site:Math.round(y1Site),y1HO:Math.round(y1HO),
        y1DF:Math.round(y1DF),y1DM:Math.round(y1DM),y1DI:Math.round(y1DI),y1DO:Math.round(y1DO),
      });
}
