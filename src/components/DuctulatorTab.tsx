/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { UnitSystem, InstallationType, DuctMaterialType, DuctShape, DuctFittingEntry } from '../types/hvac';
import {
  sizeDuctEqualFriction,
  calculateEquivalentDiameter,
  solveRectangularDimension,
  calculateDuctSheetWeight,
  getAirProperties,
  calculateFrictionFactor,
  Units,
} from '../utils/fluidMechanics';
import { DUCT_ROUGHNESS, DUCT_FITTINGS_CATALOG, DESIGN_VELOCITY_GUIDELINES } from '../utils/fittingCatalog';

// Empirical reference data from Air Duct Calculation; not a verified ASHRAE/SMACNA table.
type GeometricEntry = DuctFittingEntry & { fittingAirflowM3h?: number; fittingWidthMm?: number; fittingHeightMm?: number; radiusMm?: number; elbowAngle?: number; vanes?: number };
const geometricTypes = ['rect_elbow_90_radius', 'rect_elbow_90_vanes', 'rect_elbow_45'];
const isGeometric = (type: string) => geometricTypes.includes(type);
function interpolate(x: number, xs: number[], ys: number[]) {
  if (x <= xs[0]) return ys[0];
  for (let i=1;i<xs.length;i++) if (x<=xs[i]) return ys[i-1]+(ys[i]-ys[i-1])*(x-xs[i-1])/(xs[i]-xs[i-1]);
  return ys[ys.length-1];
}
function geometricCo(a:number,b:number,q:number,r:number,angle:number,vanes:number,nu:number): number | null {
  if (![a,b,q,r,nu].every(x=>Number.isFinite(x)&&x>0)) return null;
  const v=q/3600/(a*b/1e6), re=v*2*a*b/(a+b)/1000/nu;
  if (vanes===0) {
    if(a/b<.25||a/b>2||r/b<.25||r/b>1.5||re<63492||re>355556||angle<30||angle>90) return null;
    const matrix=[[301.86/240,142.98/240,116.51/240,105.91/240],[47.7/60,22.94/60,18.35/60,16.51/60],[39.38/60,18.87/60,15.59/60,13.13/60],[35.24/60,16.82/60,13.62/60,12.01/60],[33.59/60,15.96/60,12.60/60,11.76/60],[35.78/60,16.51/60,12.84/60,11.93/60]];
    const cg=interpolate(a/b,[.25,.5,.75,1,1.5,2],matrix.map(row=>interpolate(r/b,[.25,.5,1,1.5],row)));
    return cg*interpolate(re,[63492,95238,126984,142857,158730,174603],[1.389,1.234,1.109,1.060,1.011,1])*angle/90;
  }
  if(a!==300||b!==400||angle!==90||!Number.isInteger(vanes)||vanes<1||vanes>3) return null;
  const radiusData=[[17.37,15.77,14.70,9.88],[16.22,14.41,11.86,3.95],[14.98,11.48,8.21,5.02]];
  const flowData=[[4.97,7.15,15.77,35.47],[4.60,6.70,14.41,31.06],[3.61,5.31,11.48,23.68]];
  const flows=[2400,3000,4800,7200];
  if(q===4800&&r>=100&&r<=400) return interpolate(r,[100,150,200,400],radiusData[vanes-1])/(.6*v*v);
  if(r===150&&q>=2400&&q<=7200) return interpolate(q,flows,flowData[vanes-1].map((p,i)=>p/(.6*(flows[i]/432)**2)));
  return null;
}


interface DuctulatorTabProps {
  unitSystem: UnitSystem;
  installationType: InstallationType;
  onAddDuctSectionToNetwork?: (section: any) => void;
}

const STANDARD_ROUND_SIZES_MM = [100, 125, 150, 160, 200, 250, 315, 355, 400, 450, 500, 560, 630, 710, 800, 900, 1000, 1120, 1250];

export const DuctulatorTab: React.FC<DuctulatorTabProps> = ({
  unitSystem,
  installationType,
  onAddDuctSectionToNetwork,
}) => {
  // Sizing inputs
  const [airflowM3h, setAirflowM3h] = useState<number>(2400); // Canonical unit: m3/h (2400 m3/h = 666.7 L/s = 1412 CFM)
  const [flowUnit, setFlowUnit] = useState<'m3h' | 'ls' | 'cfm'>('m3h');
  const [targetFrictionPaM, setTargetFrictionPaM] = useState<number>(0.82); // ~0.10 in.wg/100ft
  const [tempC, setTempC] = useState<number>(20);
  const [ductMaterial, setDuctMaterial] = useState<DuctMaterialType>('galvanized_steel');
  const [shape, setShape] = useState<DuctShape>('rectangular');
  const [straightLengthM, setStraightLengthM] = useState<number>(15.0);

  // Rectangular sizing preferences (Unlocked / Auto by default, with locks as selectable options)
  const [rectLockMode, setRectLockMode] = useState<'auto' | 'height' | 'width' | 'aspectRatio' | 'manual' | 'velocity'>('auto');
  const [lockedVelocityMs, setLockedVelocityMs] = useState<number>(5);
  const [velocityHeight, setVelocityHeight] = useState(320);
  const [velocityHeightLocked, setVelocityHeightLocked] = useState(true);
  const [dimensionIncrement, setDimensionIncrement] = useState(10);
  const [dimensionPriority, setDimensionPriority] = useState<'balanced' | 'velocity'>('balanced');
  const [velocityTolerance, setVelocityTolerance] = useState(1);
  const [selectedVelocitySize, setSelectedVelocitySize] = useState<string | null>(null);
  const [frictionLocked, setFrictionLocked] = useState(false);
  const [lockedFrictionPaM, setLockedFrictionPaM] = useState(0.82);
  const velocityLocked = rectLockMode === 'velocity';
  const sizingMethod = velocityLocked ? (frictionLocked ? 'combined' : 'velocity') : rectLockMode === 'manual' ? 'manual' : 'friction';
  const [manualDiameterMm, setManualDiameterMm] = useState(400);
  const changeSizingMethod = (method: string) => {
    setSelectedVelocitySize(null);
    if (method === 'velocity' || method === 'combined') {
      setRectLockMode('velocity');
      if (method === 'combined' && !frictionLocked) setLockedFrictionPaM(Math.max(0.001, aerodynamicResult.unitFrictionPaM));
      setFrictionLocked(method === 'combined');
    } else { setFrictionLocked(false); setRectLockMode(method === 'manual' ? 'manual' : 'auto'); }
  };
  const requiredAreaM2 = Math.max(0, airflowM3h) / 3600 / lockedVelocityMs;
  const [fixedHeightMm, setFixedHeightMm] = useState<number>(300);
  const [fixedWidthMm, setFixedWidthMm] = useState<number>(500);
  const [manualWidthMm, setManualWidthMm] = useState<number>(500);
  const [manualHeightMm, setManualHeightMm] = useState<number>(300);
  const [targetAspectRatio, setTargetAspectRatio] = useState<number>(1.2);

  // Fitting additions for this duct section
  const [selectedFittings, setSelectedFittings] = useState<GeometricEntry[]>([
  ]);

  // Selected fitting to add
  const [fittingToAddType, setFittingToAddType] = useState<string>('weather_louvre_intake');
  const [accessoryCategoryFilter, setAccessoryCategoryFilter] = useState<string>('all');
  const [fittingAirflowInput,setFittingAirflowInput]=useState<string>('');
  const [fittingWidthInput,setFittingWidthInput]=useState<string>('');
  const [fittingHeightInput,setFittingHeightInput]=useState<string>('');
  const [radiusMm,setRadiusMm]=useState(150);
  const [elbowAngle,setElbowAngle]=useState(90);
  const [vanes,setVanes]=useState(0);
  const [fittingQty, setFittingQty] = useState<number>(1);
  const [damperAngle, setDamperAngle] = useState<number>(0);
  const [flexSagPct, setFlexSagPct] = useState<number>(15);
  const [flexLengthM, setFlexLengthM] = useState<number>(3.0);

  // User-inputted custom accessory mode with actual pressure drop in Pa
  const [accessoryInputMode, setAccessoryInputMode] = useState<'ashrae_catalog' | 'direct_pa'>('ashrae_catalog');
  const [customAccessoryName, setCustomAccessoryName] = useState<string>('Certified Vendor Filter Unit');
  const [customPressureDropPa, setCustomPressureDropPa] = useState<number>(65.0);
  const [customAccessoryCategory, setCustomAccessoryCategory] = useState<string>('filter');
  const [customAccessoryQty, setCustomAccessoryQty] = useState<number>(1);

  // Added notification feedback
  const [showAddedBanner, setShowAddedBanner] = useState(false);

  const roughnessMm = DUCT_ROUGHNESS[ductMaterial]?.roughnessMm || 0.09;
  const airProps = useMemo(() => getAirProperties(tempC), [tempC]);

  // Perform ASHRAE Equal Friction sizing for circular equivalent
  const equalFrictionResult = useMemo(() => {
    return sizeDuctEqualFriction(airflowM3h, targetFrictionPaM, roughnessMm / 1000, tempC);
  }, [airflowM3h, targetFrictionPaM, roughnessMm, tempC]);

  // Search commercial sizes for the closest actual velocity, subject to optional friction cap.
  const velocityCandidates = useMemo(() => {
    if (!velocityLocked) return [];
    const q = Math.max(0, airflowM3h) / 3600;
    type Candidate = { w: number; h: number; velocity: number; friction: number; score: number; feasible: boolean };
    const best: Candidate[] = [];
    const compare = (a: Candidate, b: Candidate) => {
      if (a.feasible !== b.feasible) return Number(b.feasible) - Number(a.feasible);
      if (!a.feasible) return a.friction - b.friction || a.w / a.h - b.w / b.h;
      if (shape === 'rectangular' && !velocityHeightLocked && dimensionPriority === 'balanced') {
        const ea = Math.abs(a.velocity / lockedVelocityMs - 1), eb = Math.abs(b.velocity / lockedVelocityMs - 1);
        const ra = Math.max(a.w / a.h, a.h / a.w), rb = Math.max(b.w / b.h, b.h / b.w);
        // Avoid elongated sections winning solely by meeting a tight velocity tolerance.
        // Compact candidates (up to 2:1) within tolerance get geometric priority.
        const aa = ea <= velocityTolerance / 100 + 1e-12 && ra <= 2;
        const bb = eb <= velocityTolerance / 100 + 1e-12 && rb <= 2;
        if (aa !== bb) return Number(bb) - Number(aa);
        if (aa && bb) return ra - rb || ea - eb || a.friction - b.friction;
      }
      return a.score - b.score || a.w / a.h - b.w / b.h;
    };
    const consider = (w: number, h: number) => {
      const area = shape === 'round' ? Math.PI * (w / 1000) ** 2 / 4 : w * h / 1e6;
      const dh = shape === 'round' ? w / 1000 : 2 * w * h / (w + h) / 1000;
      const velocity = q / area;
      const re = velocity * dh / airProps.kinematicViscosity;
      const friction = re > 0 ? calculateFrictionFactor(re, roughnessMm / 1000, dh) / dh * airProps.density * velocity ** 2 / 2 : 0;
      const feasible = !frictionLocked || friction <= lockedFrictionPaM + 1e-9;
      const score = Math.abs(velocity - lockedVelocityMs) / lockedVelocityMs + 0.005 * (Math.max(w / h, h / w) - 1);
      const c = { w, h, velocity, friction, score, feasible };
      if (best.length < 5 || compare(c, best[best.length - 1]) < 0) {
        best.push(c); best.sort(compare); if (best.length > 5) best.pop();
      }
    };
    if (shape === 'round') {
      STANDARD_ROUND_SIZES_MM.forEach(d => consider(d, d));
    } else {
      if (velocityHeightLocked) {
        const h = velocityHeight;
        for (let w = Math.max(dimensionIncrement, Math.ceil(Math.max(100, h / 4) / dimensionIncrement) * dimensionIncrement); w <= Math.min(3000, 4 * h); w += dimensionIncrement) consider(w, h);
      } else {
        for (let h = 100; h <= 2000; h += dimensionIncrement) {
          for (let w = h; w <= Math.min(3000, 4 * h); w += dimensionIncrement) consider(w, h);
        }
      }
    }
    return best;
  }, [velocityLocked, airflowM3h, shape, airProps, roughnessMm, lockedVelocityMs, frictionLocked, lockedFrictionPaM, dimensionIncrement, velocityHeight, velocityHeightLocked, dimensionPriority, velocityTolerance]);
  const referenceDiameterM = Math.sqrt(4 * requiredAreaM2 / Math.PI);
  const referenceRe = lockedVelocityMs * referenceDiameterM / airProps.kinematicViscosity;
  const referenceFriction = referenceDiameterM > 0 ? calculateFrictionFactor(referenceRe, roughnessMm / 1000, referenceDiameterM) / referenceDiameterM * airProps.density * lockedVelocityMs ** 2 / 2 : 0;
  const velocitySize = velocityCandidates.find(c => c.feasible && `${c.w}x${c.h}` === selectedVelocitySize) ?? velocityCandidates[0] ?? null;

  // Find nearest standard commercial diameter
  const exactDiameterMm = velocityLocked ? Math.sqrt(4 * requiredAreaM2 / Math.PI) * 1000 : equalFrictionResult.diameterM * 1000;
  const nearestStdDiaMm = useMemo(() => {
    if (shape === 'round' && rectLockMode === 'manual') return manualDiameterMm;
    if (velocityLocked && velocitySize) return velocitySize.w;
    return STANDARD_ROUND_SIZES_MM.reduce((prev, curr) =>
      Math.abs(curr - exactDiameterMm) < Math.abs(prev - exactDiameterMm) ? curr : prev
    );
  }, [exactDiameterMm, velocityLocked, velocitySize, shape, rectLockMode, manualDiameterMm]);

  // Filtered duct accessories catalog based on category
  const filteredCatalog = useMemo(() => {
    if (accessoryCategoryFilter === 'all') return DUCT_FITTINGS_CATALOG;
    return DUCT_FITTINGS_CATALOG.filter((item) => item.category === accessoryCategoryFilter);
  }, [accessoryCategoryFilter]);

  // Dimensions based on shape and lock mode
  const { widthMm, heightMm, equivDiameterMm, hydDiameterMm, aspectRatio } = useMemo(() => {
    if (shape === 'round') {
      return {
        widthMm: nearestStdDiaMm,
        heightMm: nearestStdDiaMm,
        equivDiameterMm: nearestStdDiaMm,
        hydDiameterMm: nearestStdDiaMm,
        aspectRatio: 1.0,
      };
    }

    let calculatedW = fixedWidthMm;
    let calculatedH = fixedHeightMm;

    if (rectLockMode === 'velocity') {
      calculatedH = velocitySize?.h ?? 100;
      calculatedW = velocitySize?.w ?? 100;
    } else if (rectLockMode === 'auto') {
      // Unlocked / Unconstrained: automatically finds the most aerodynamic, compact near-square section (aspect ratio ~1.15 to 1.25)
      // De = 1.30 * (W * H)^0.625 / (W + H)^0.25 with W = 1.20 * H
      const ratio = 1.20;
      const num = Math.pow(ratio, 0.625);
      const den = Math.pow(1 + ratio, 0.25);
      const hM = equalFrictionResult.diameterM / (1.30 * (num / den));
      calculatedH = Math.max(100, Math.round((hM * 1000) / 25) * 25);
      calculatedW = Math.max(100, Math.round((calculatedH * ratio) / 25) * 25);
    } else if (rectLockMode === 'manual') {
      // Direct manual custom dimension entry
      calculatedW = Math.max(50, manualWidthMm);
      calculatedH = Math.max(50, manualHeightMm);
    } else if (rectLockMode === 'height') {
      // Locked height (e.g. shallow ceiling void)
      calculatedH = fixedHeightMm;
      calculatedW = Math.round(solveRectangularDimension(equalFrictionResult.diameterM, fixedHeightMm / 1000) * 1000);
      calculatedW = Math.max(100, Math.round(calculatedW / 25) * 25);
    } else if (rectLockMode === 'width') {
      // Locked width (e.g. wall riser shaft)
      calculatedW = fixedWidthMm;
      calculatedH = Math.round(solveRectangularDimension(equalFrictionResult.diameterM, fixedWidthMm / 1000) * 1000);
      calculatedH = Math.max(100, Math.round(calculatedH / 25) * 25);
    } else {
      // Aspect ratio mode
      const num = Math.pow(targetAspectRatio, 0.625);
      const den = Math.pow(1 + targetAspectRatio, 0.25);
      const hM = equalFrictionResult.diameterM / (1.30 * (num / den));
      calculatedH = Math.max(100, Math.round((hM * 1000) / 25) * 25);
      calculatedW = Math.max(100, Math.round((calculatedH * targetAspectRatio) / 25) * 25);
    }

    const eqDMm = calculateEquivalentDiameter(calculatedW / 1000, calculatedH / 1000) * 1000;
    const hydDMm = (2 * calculatedW * calculatedH) / (calculatedW + calculatedH);
    const ar = Number((Math.max(calculatedW, calculatedH) / Math.min(calculatedW, calculatedH)).toFixed(2));

    return {
      widthMm: calculatedW,
      heightMm: calculatedH,
      equivDiameterMm: Math.round(eqDMm),
      hydDiameterMm: Math.round(hydDMm),
      aspectRatio: ar,
    };
  }, [
    shape,
    nearestStdDiaMm,
    rectLockMode,
    fixedHeightMm,
    fixedWidthMm,
    manualWidthMm,
    manualHeightMm,
    targetAspectRatio,
    requiredAreaM2,
    velocitySize,
    equalFrictionResult.diameterM,
  ]);

  const fittingWidthMm = fittingWidthInput === '' ? widthMm : Number(fittingWidthInput);
  const fittingHeightMm = fittingHeightInput === '' ? heightMm : Number(fittingHeightInput);
  const fittingAirflowM3h = fittingAirflowInput === '' ? airflowM3h : Number(fittingAirflowInput);
  const fittingVelocity = fittingWidthMm > 0 && fittingHeightMm > 0 ? fittingAirflowM3h/3600/(fittingWidthMm*fittingHeightMm/1e6) : NaN;
  const fittingPv = 0.5*airProps.density*fittingVelocity**2;

  // Actual hydraulic & aerodynamic calculation for selected shape & size
  const aerodynamicResult = useMemo(() => {
    const areaM2 = shape === 'round'
      ? (Math.PI * Math.pow(nearestStdDiaMm / 1000, 2)) / 4
      : (widthMm * heightMm) / 1000000;

    const flowM3s = airflowM3h / 3600;
    const vel = flowM3s / areaM2;
    const pv = 0.5 * airProps.density * vel * vel;

    const effDiaM = shape === 'round' ? nearestStdDiaMm / 1000 : velocityLocked || rectLockMode === 'manual' ? 2 * widthMm * heightMm / (widthMm + heightMm) / 1000 : calculateEquivalentDiameter(widthMm / 1000, heightMm / 1000);
    const frictionVelocity = shape === 'rectangular' && !velocityLocked && rectLockMode !== 'manual' ? flowM3s / (Math.PI * effDiaM ** 2 / 4) : vel;
    const re = (frictionVelocity * effDiaM) / airProps.kinematicViscosity;
    const f = re > 0 ? calculateFrictionFactor(re, roughnessMm / 1000, effDiaM) : 0;
    const unitFrictionPaM = f / effDiaM * 0.5 * airProps.density * frictionVelocity ** 2;
    const straightDp = unitFrictionPaM * straightLengthM;

    // Minor loss fittings & accessories (ASHRAE Co coefficients & user-inputted direct Pa accessories)
    let fittingsTotalDp = 0;
    const evaluatedFittings = selectedFittings.map((fit) => {
      let loss = 0;
      let co = fit.calculatedLossCo;

      if (isGeometric(fit.type)) {
        const a=fit.fittingHeightMm ?? heightMm, b=fit.fittingWidthMm ?? widthMm;
        const localFlow=fit.fittingAirflowM3h ?? airflowM3h;
        const localVelocity=localFlow/3600/(a*b/1e6);
        co=geometricCo(a,b,localFlow,fit.radiusMm ?? 150,fit.elbowAngle ?? 90,fit.vanes ?? 0,airProps.kinematicViscosity) ?? NaN;
        loss=co*0.5*airProps.density*localVelocity**2*fit.quantity;
      } else if (fit.lossMethod === 'direct_pressure_drop' && fit.directPressureDropPa !== undefined && fit.directPressureDropPa > 0) {
        // User inputted actual pressure drop in Pa
        loss = fit.directPressureDropPa * fit.quantity;
        co = pv > 0 ? Number((fit.directPressureDropPa / pv).toFixed(2)) : fit.calculatedLossCo;
      } else {
        // Standard ASHRAE local loss coefficient: ΔP = Co * Pv * quantity
        loss = co * pv * fit.quantity;
      }

      if (fit.type === 'flex_duct_run') {
        const comp = fit.flexCompressionPct ?? 15;
        const compMultiplier = comp === 30 ? 3.8 : comp === 15 ? 2.4 : comp === 4 ? 1.6 : 1.3;
        loss = 2.0 * compMultiplier * (fit.flexLengthM ?? 3.0);
        co = pv > 0 ? Number((loss / (pv * fit.quantity)).toFixed(2)) : fit.calculatedLossCo;
      }

      fittingsTotalDp += loss;
      return { ...fit, calculatedLossCo: co, pressureDropPa: loss };
    });

    const totalDp = straightDp + fittingsTotalDp;
    const boq = calculateDuctSheetWeight(
      shape,
      shape === 'round' ? nearestStdDiaMm : widthMm,
      shape === 'round' ? 0 : heightMm,
      straightLengthM
    );

    return {
      areaM2,
      velocityMs: vel,
      velocityPressurePa: pv,
      reynolds: re,
      frictionFactor: f,
      unitFrictionPaM,
      straightDp,
      fittings: evaluatedFittings,
      fittingsTotalDp,
      totalDp,
      boq,
    };
  }, [
    shape,
    nearestStdDiaMm,
    widthMm,
    heightMm,
    equivDiameterMm,
    rectLockMode,
    velocityLocked,
    airflowM3h,
    airProps,
    roughnessMm,
    straightLengthM,
    selectedFittings,
  ]);

  // Guidelines check
  const velocityLimits = DESIGN_VELOCITY_GUIDELINES[installationType];
  const isVelocityExceeded = aerodynamicResult.velocityMs > velocityLimits.ductMainMaxMs;

  // Add standard ASHRAE catalog fitting handler (ΔP = Co * Pv)
  const handleAddFitting = () => {
    const def = DUCT_FITTINGS_CATALOG.find((f) => f.type === fittingToAddType);
    if (!def) return;

    let lossCo = def.defaultCo;
    if (def.type === 'vcd_opposed_blade') {
      if (damperAngle === 15) lossCo = 0.52;
      else if (damperAngle === 30) lossCo = 1.80;
      else if (damperAngle === 45) lossCo = 6.40;
    } else if (def.type === 'vcd_parallel_blade') {
      if (damperAngle === 15) lossCo = 0.85;
      else if (damperAngle === 30) lossCo = 3.20;
      else if (damperAngle === 45) lossCo = 12.0;
    }

    const geo = isGeometric(def.type);
    const computed = geo ? geometricCo(fittingHeightMm,fittingWidthMm,fittingAirflowM3h,radiusMm,elbowAngle,vanes,airProps.kinematicViscosity) : null;
    if (geo && computed === null) return;
    if (computed !== null) lossCo = computed;
    const newFit: GeometricEntry = {
      ...(geo ? {radiusMm,elbowAngle,vanes,fittingWidthMm,fittingHeightMm,fittingAirflowM3h} : {}),
      id: Math.random().toString(36).substring(2, 9),
      type: def.type,
      name: geo ? 'Rectangular Radius Elbow (Experimental)' : def.name,
      category: def.category,
      quantity: fittingQty,
      lossMethod: 'ashrae_coefficient',
      damperAngleDeg: def.hasDamperAngle ? damperAngle : undefined,
      flexCompressionPct: def.hasFlexParameters ? flexSagPct : undefined,
      flexLengthM: def.hasFlexParameters ? flexLengthM : undefined,
      calculatedLossCo: lossCo,
      pressureDropPa: lossCo * (geo ? fittingPv : aerodynamicResult.velocityPressurePa) * fittingQty,
    };

    setSelectedFittings([...selectedFittings, newFit]);
  };

  // Add user-inputted custom accessory with actual direct pressure drop in Pa
  const handleAddCustomFitting = () => {
    if (!customAccessoryName.trim() || customPressureDropPa <= 0) return;
    const pv = aerodynamicResult.velocityPressurePa;
    const equivCo = pv > 0 ? Number((customPressureDropPa / pv).toFixed(2)) : 1.0;

    const newFit: DuctFittingEntry = {
      id: Math.random().toString(36).substring(2, 9),
      type: 'custom_user_accessory',
      name: customAccessoryName.trim(),
      category: customAccessoryCategory as any,
      quantity: customAccessoryQty,
      lossMethod: 'direct_pressure_drop',
      directPressureDropPa: customPressureDropPa,
      calculatedLossCo: equivCo,
      pressureDropPa: customPressureDropPa * customAccessoryQty,
    };

    setSelectedFittings([...selectedFittings, newFit]);
  };

  const handleRemoveFitting = (id: string) => {
    setSelectedFittings(selectedFittings.filter((f) => f.id !== id));
  };

  const handleSendToNetwork = () => {
    if (!Number.isFinite(aerodynamicResult.totalDp)) return;
    if (velocityLocked && velocitySize && !velocitySize.feasible) return;
    if (onAddDuctSectionToNetwork) {
      const section = {
        id: `duct-sec-${Date.now()}`,
        name: `${shape === 'round' ? `Ø${nearestStdDiaMm}mm` : `${widthMm}x${heightMm}mm`} Duct Run (${Math.round(airflowM3h)} m³/h)`,
        airflowM3h,
        shape,
        diameterMm: shape === 'round' ? nearestStdDiaMm : Math.round(equivDiameterMm),
        widthMm,
        heightMm,
        equivalentDiameterMm: equivDiameterMm,
        hydraulicDiameterMm: hydDiameterMm,
        aspectRatio,
        lengthM: straightLengthM,
        material: ductMaterial,
        roughnessMm,
        velocityMs: aerodynamicResult.velocityMs,
        velocityPressurePa: aerodynamicResult.velocityPressurePa,
        reynoldsNumber: aerodynamicResult.reynolds,
        frictionFactor: aerodynamicResult.frictionFactor,
        unitFrictionRatePaM: aerodynamicResult.unitFrictionPaM,
        straightPressureDropPa: aerodynamicResult.straightDp,
        fittings: aerodynamicResult.fittings,
        fittingsPressureDropPa: aerodynamicResult.fittingsTotalDp,
        totalPressureDropPa: aerodynamicResult.totalDp,
        cumulativePressureDropPa: aerodynamicResult.totalDp,
        sheetGaugeGa: aerodynamicResult.boq.gauge,
        sheetThicknessMm: aerodynamicResult.boq.thicknessMm,
        surfaceAreaM2: aerodynamicResult.boq.surfaceAreaM2,
        sheetWeightKg: aerodynamicResult.boq.weightKg,
        insulationAreaM2: aerodynamicResult.boq.insulationAreaM2,
      };
      onAddDuctSectionToNetwork(section);
      setShowAddedBanner(true);
      setTimeout(() => setShowAddedBanner(false), 3000);
    }
  };

  // Helper values for flow inputs in active unit
  const currentFlowDisplayValue = useMemo(() => {
    if (flowUnit === 'ls') {
      return Number((airflowM3h / 3.6).toFixed(1));
    } else if (flowUnit === 'cfm') {
      return Math.round(Units.m3hToCfm(airflowM3h));
    }
    return Math.round(airflowM3h);
  }, [airflowM3h, flowUnit]);

  return (
    <div className="space-y-6">
      {/* Title & Introduction */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              EndyFlowCalc · ASHRAE Equal Friction Duct Sizing &amp; Accessories
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Optimized airflow duct sizing supporting L/s, m³/h and CFM, unlocked/free dimensions, and comprehensive HVAC accessories (Weather Louvres, Filters, Sound Attenuators, Diffusers, Dampers, Coils).
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleSendToNetwork}
              disabled={velocityLocked && velocitySize?.feasible === false}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors shadow-xs"
            >
              + Add Section to Network
            </button>
          </div>
        </div>
        {showAddedBanner && (
          <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 rounded flex items-center justify-between">
            <span>Successfully added duct section to the active Network Builder!</span>
            <span className="font-semibold cursor-pointer" onClick={() => setShowAddedBanner(false)}>✕</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Sizing Parameters (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                1. Airflow &amp; Equal Friction Target
              </h2>
              {/* Flow Unit Switcher: m3/h vs L/s vs CFM */}
              <div className="flex items-center bg-slate-100 p-0.5 rounded border border-slate-200 text-xs">
                <button
                  onClick={() => setFlowUnit('m3h')}
                  className={`px-2 py-0.5 rounded font-medium transition-colors ${
                    flowUnit === 'm3h' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  m³/h
                </button>
                <button
                  onClick={() => setFlowUnit('ls')}
                  className={`px-2 py-0.5 rounded font-medium transition-colors ${
                    flowUnit === 'ls' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  L/s
                </button>
                <button
                  onClick={() => setFlowUnit('cfm')}
                  className={`px-2 py-0.5 rounded font-medium transition-colors ${
                    flowUnit === 'cfm' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  CFM
                </button>
              </div>
            </div>

            {/* Airflow input */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5">
                <span>
                  Airflow Rate (in <span className="font-bold text-blue-700">{flowUnit === 'ls' ? 'L/s (Liters/sec)' : flowUnit === 'm3h' ? 'm³/h' : 'CFM'}</span>)
                </span>
                <span className="text-slate-500 font-mono text-[11px]">
                  {Math.round(airflowM3h).toLocaleString()} m³/h · {(airflowM3h / 3.6).toFixed(1)} L/s · {Math.round(Units.m3hToCfm(airflowM3h)).toLocaleString()} CFM
                </span>
              </div>
              <input
                type="number"
                min="1"
                max="200000"
                step={flowUnit === 'ls' ? '10' : '50'}
                value={currentFlowDisplayValue}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  if (flowUnit === 'ls') {
                    setAirflowM3h(val * 3.6);
                  } else if (flowUnit === 'cfm') {
                    setAirflowM3h(Units.cfmToM3h(val));
                  } else {
                    setAirflowM3h(val);
                  }
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-2 text-sm font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
              />

              {/* Quick airflow presets adapted to selected unit */}
              <div className="flex items-center gap-1.5 mt-2 overflow-x-auto">
                <span className="text-xs text-slate-400">Presets:</span>
                {flowUnit === 'ls' ? (
                  [150, 300, 600, 1000, 2000].map((flowLs) => (
                    <button
                      key={flowLs}
                      onClick={() => setAirflowM3h(flowLs * 3.6)}
                      className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                        Math.round(airflowM3h / 3.6) === flowLs
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-medium'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {flowLs} L/s
                    </button>
                  ))
                ) : flowUnit === 'cfm' ? (
                  [300, 700, 1400, 2500, 5000].map((flowCfm) => (
                    <button
                      key={flowCfm}
                      onClick={() => setAirflowM3h(Units.cfmToM3h(flowCfm))}
                      className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                        Math.round(Units.m3hToCfm(airflowM3h)) === flowCfm
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-medium'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {flowCfm} CFM
                    </button>
                  ))
                ) : (
                  [600, 1200, 2400, 4800, 9600].map((flow) => (
                    <button
                      key={flow}
                      onClick={() => setAirflowM3h(flow)}
                      className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                        airflowM3h === flow
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-medium'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {flow} m³/h
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold">Sizing Calculation Method</label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {([{id:'friction',label:'Equal Friction',desc:'Airflow + friction target'},{id:'velocity',label:'Velocity Method',desc:'Airflow + desired velocity'},{id:'manual',label:'Manual Dimensions',desc:'Airflow + duct size'},{id:'combined',label:'Combined Constraints',desc:'Velocity + friction limit'}]).map(m => <button type="button" key={m.id} onClick={() => changeSizingMethod(m.id)} className={`p-2 rounded border text-left ${sizingMethod === m.id ? 'bg-blue-50 border-blue-400' : 'border-slate-200'}`}><div className="font-semibold">{m.label}</div><div className="text-slate-500">{m.desc}</div></button>)}
              </div>
            </div>
            {sizingMethod === 'manual' && shape === 'round' && <label className="block text-xs font-semibold">Manual diameter (mm)<input type="number" min="50" value={manualDiameterMm} onChange={e => {const n=Number(e.target.value); if(Number.isFinite(n)&&n>=50)setManualDiameterMm(n);}} className="w-full border rounded p-2" /></label>}
            {/* Target Friction Rate */}
            {sizingMethod === 'friction' && <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5">
                <span>Target Friction Rate (Pa/m)</span>
                <span className="text-slate-500 font-mono">
                  {targetFrictionPaM.toFixed(2)} Pa/m · {Units.paMToInWg100ft(targetFrictionPaM).toFixed(3)} in.wg/100ft
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  disabled={velocityLocked}
                  min="0.2"
                  max="3.0"
                  step="0.05"
                  value={targetFrictionPaM}
                  onChange={(e) => setTargetFrictionPaM(parseFloat(e.target.value))}
                  className="flex-1 accent-blue-600 cursor-pointer"
                />
                <input
                  type="number"
                  disabled={velocityLocked}
                  min="0.1"
                  max="5.0"
                  step="0.05"
                  value={Number(targetFrictionPaM.toFixed(2))}
                  onChange={(e) => setTargetFrictionPaM(parseFloat(e.target.value) || 0.82)}
                  className="w-20 bg-slate-50 border border-slate-300 rounded px-2 py-1 text-xs font-mono text-right"
                />
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Indicative design range: 0.8 to 1.0 Pa/m; select according to project requirements.
              </div>
            </div>}

            {/* Air Temperature & Straight Length */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Air Temp ({unitSystem === 'SI' ? '°C' : '°F'})
                </label>
                <input
                  type="number"
                  value={tempC}
                  onChange={(e) => setTempC(parseFloat(e.target.value) || 20)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">
                  Straight Length ({unitSystem === 'SI' ? 'm' : 'ft'})
                </label>
                <input
                  type="number"
                  min="1"
                  value={straightLengthM}
                  onChange={(e) => setStraightLengthM(parseFloat(e.target.value) || 10)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">Duct Material &amp; Roughness</label>
              <select
                value={ductMaterial}
                onChange={(e) => setDuctMaterial(e.target.value as DuctMaterialType)}
                className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs"
              >
                {Object.entries(DUCT_ROUGHNESS).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.name} (ε = {val.roughnessMm} mm)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Section Geometry: Round vs Rectangular with Unlocked & Lock Modes */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              2. Duct Shape &amp; Dimension Constraint Options
            </h2>

            {/* Shape toggle */}
            <div className="flex p-1 bg-slate-100 rounded-lg">
              <button
                onClick={() => setShape('rectangular')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  shape === 'rectangular' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rectangular Duct
              </button>
              <button
                onClick={() => setShape('round')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  shape === 'round' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Circular / Round Duct
              </button>
            </div>

            {shape === 'round' && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button type="button" onClick={() => setRectLockMode('auto')} className={`p-2 rounded border ${!velocityLocked ? 'bg-blue-50 border-blue-400' : 'border-slate-200'}`}>Auto (Equal Friction)</button>
                <button type="button" onClick={() => setRectLockMode('velocity')} className={`p-2 rounded border text-left transition-colors ${velocityLocked ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                    <div className="font-semibold">Lock Velocity</div>
                    <div className="text-[10px] text-slate-500 font-normal">Fixed air velocity</div>
                  </button>
              </div>
            )}
            {velocityLocked && (
              <div className="p-3 border border-blue-200 rounded space-y-2 text-xs">
                <label className="block font-semibold">Locked Air Velocity (m/s)</label>
                <input type="number" min="0.1" step="0.1" value={lockedVelocityMs} onChange={e => { const v = Number(e.target.value); if (Number.isFinite(v) && v > 0) setLockedVelocityMs(v); }} className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1.5 font-mono" />
                {shape === 'rectangular' && <label className="block font-semibold">Dimension increment (mm)
                  <select value={dimensionIncrement} onChange={e => { setDimensionIncrement(Number(e.target.value)); setSelectedVelocitySize(null); }} className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1.5">
                    {[5, 10, 25, 50].map(n => <option key={n} value={n}>{n} mm</option>)}
                  </select>
                </label>}
                {shape === 'rectangular' && <div className="space-y-1">
                  <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={velocityHeightLocked} onChange={e => { setVelocityHeightLocked(e.target.checked); setSelectedVelocitySize(null); }} /> Lock Height with Velocity</label>
                  {velocityHeightLocked && <label className="block">Height H (mm)
                    <input type="number" min="100" max="2000" step="10" value={velocityHeight} onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 100 && n <= 2000) { setVelocityHeight(n); setSelectedVelocitySize(null); } }} className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1.5" />
                  </label>}
                </div>}
                {shape === 'rectangular' && !velocityHeightLocked && <div className="space-y-1">
                  <label className="block font-semibold">Dimension Selection Priority
                    <select value={dimensionPriority} onChange={e => { setDimensionPriority(e.target.value === 'velocity' ? 'velocity' : 'balanced'); setSelectedVelocitySize(null); }} className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1.5">
                      <option value="balanced">Balanced Geometry</option>
                      <option value="velocity">Original Velocity Priority</option>
                    </select>
                  </label>
                  {dimensionPriority === 'balanced' && <label className="block">Velocity tolerance (%)
                    <input type="number" min="0.5" max="5" step="0.5" value={velocityTolerance} onChange={e => { const n=Number(e.target.value); if(Number.isFinite(n)&&n>=0.5&&n<=5){setVelocityTolerance(n);setSelectedVelocitySize(null);} }} className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1.5"/>
                  </label>}
                  {dimensionPriority === 'balanced' && <div className="text-slate-500">Prefers near-square sizes within tolerance and aspect ratio up to 2:1; otherwise uses original ranking. Friction limit always takes priority.</div>}
                  {dimensionPriority === 'balanced' && velocitySize?.feasible && (Math.abs(velocitySize.velocity / lockedVelocityMs - 1) > velocityTolerance / 100 + 1e-12 || Math.max(velocitySize.w / velocitySize.h, velocitySize.h / velocitySize.w) > 2) && <div className="text-amber-700">Selected size is outside the balanced geometry preference.</div>}
                </div>}
                <div>Reference circular diameter (equal area): {(referenceDiameterM * 1000).toFixed(1)} mm</div>
                <div>Reference circular friction: {referenceFriction.toFixed(3)} Pa/m</div>
                <div className="text-slate-500">Reference uses desired velocity and theoretical circular area; actual friction below uses selected duct geometry.</div>
                <div>Required area: {requiredAreaM2.toFixed(4)} m²</div>
                <div>Actual velocity: {aerodynamicResult.velocityMs.toFixed(2)} m/s · Target: {lockedVelocityMs.toFixed(2)} m/s</div>
                <div>Velocity deviation: {((aerodynamicResult.velocityMs / lockedVelocityMs - 1) * 100).toFixed(2)}%</div>
                <div>Calculated friction: {aerodynamicResult.unitFrictionPaM.toFixed(3)} Pa/m</div>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={frictionLocked} onChange={e => {
                    if (e.target.checked) setLockedFrictionPaM(Math.max(0.001, aerodynamicResult.unitFrictionPaM));
                    setFrictionLocked(e.target.checked);
                  }} /> Lock Friction (maximum Pa/m)
                </label>
                {frictionLocked && <label className="block">Friction limit (Pa/m)
                  <input type="number" min="0.001" step="0.001" value={lockedFrictionPaM} onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && n > 0) setLockedFrictionPaM(n); }} className="w-full bg-slate-50 border border-slate-300 rounded px-2 py-1.5 font-mono" />
                </label>}
                {velocitySize?.feasible === false && <div role="alert" className="text-red-700 font-semibold">No commercial size meets the friction limit within the available size range. Showing lowest-friction candidate; network export disabled.</div>}
                <div className="overflow-x-auto">
                  <div className="font-semibold mb-1">Recommended and alternative sizes</div>
                  <table className="w-full text-xs text-left">
                    <thead><tr><th>Size (mm)</th><th>m/s</th><th>Pa/m</th><th>Deviation</th></tr></thead>
                    <tbody>{velocityCandidates.map(c => <tr key={`${c.w}x${c.h}`}>
                      <td><button type="button" disabled={!c.feasible} onClick={() => setSelectedVelocitySize(`${c.w}x${c.h}`)} className={`border rounded px-1 py-1 ${velocitySize === c ? 'bg-blue-100 border-blue-500 font-bold' : 'border-slate-200'} disabled:opacity-50`}>{shape === 'round' ? `Ø ${c.w}` : `${c.w} × ${c.h}`}</button></td>
                      <td>{c.velocity.toFixed(3)}</td><td>{c.friction.toFixed(3)}</td><td>{((c.velocity / lockedVelocityMs - 1) * 100).toFixed(2)}%</td>
                    </tr>)}</tbody>
                  </table>
                  <button type="button" onClick={() => setSelectedVelocitySize(null)} className="text-blue-700 underline mt-1">Use automatic recommendation</button>
                </div>
                <div className="text-slate-500">Commercial sizes prioritize proximity to desired velocity (which may be exceeded), with a small preference for compact sections. When locked, friction is a maximum, not an exact value. Darcy-Weisbach uses hydraulic diameter and actual velocity.</div>
              </div>
            )}
            {shape === 'round' ? (
              <div className="space-y-3">
                <div className="p-3 bg-slate-50 rounded-md border border-slate-200">
                  <div className="text-xs text-slate-500">Theoretical Circular Diameter</div>
                  <div className="text-lg font-mono font-bold text-slate-900">
                    Ø {exactDiameterMm.toFixed(1)} mm ({Units.mmToInch(exactDiameterMm).toFixed(1)}")
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Nearest standard commercial size: <span className="font-semibold text-blue-700">Ø {nearestStdDiaMm} mm ({Units.mmToInch(nearestStdDiaMm).toFixed(0)}")</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>Dimension Sizing Strategy:</span>
                </div>

                {/* 5 Dimension Modes: Unlocked/Auto, Lock Height, Lock Width, Lock Aspect Ratio, Manual */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
                  <button
                    onClick={() => setRectLockMode('auto')}
                    className={`p-2 rounded border text-left transition-colors ${
                      rectLockMode === 'auto'
                        ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold">Auto (Unlocked)</div>
                    <div className="text-[10px] text-slate-500 font-normal">Optimal near-square</div>
                  </button>
                  <button
                    onClick={() => setRectLockMode('height')}
                    className={`p-2 rounded border text-left transition-colors ${
                      rectLockMode === 'height'
                        ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold">Lock Height</div>
                    <div className="text-[10px] text-slate-500 font-normal">For ceiling voids</div>
                  </button>
                  <button
                    onClick={() => setRectLockMode('width')}
                    className={`p-2 rounded border text-left transition-colors ${
                      rectLockMode === 'width'
                        ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold">Lock Width</div>
                    <div className="text-[10px] text-slate-500 font-normal">For shafts &amp; risers</div>
                  </button>
                  <button
                    onClick={() => setRectLockMode('aspectRatio')}
                    className={`p-2 rounded border text-left transition-colors ${
                      rectLockMode === 'aspectRatio'
                        ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold">Lock Ratio</div>
                    <div className="text-[10px] text-slate-500 font-normal">Aspect ratio slider</div>
                  </button>
                  <button
                    onClick={() => setRectLockMode('manual')}
                    className={`p-2 rounded border text-left transition-colors ${
                      rectLockMode === 'manual'
                        ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold">Manual Dimensions (Unlocked)</div>
                    <div className="text-[10px] text-slate-500 font-normal">Directly specify both W &amp; H to evaluate existing sizes</div>
                  </button>
                  <button type="button" onClick={() => setRectLockMode('velocity')} className={`p-2 rounded border text-left transition-colors ${velocityLocked ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                    <div className="font-semibold">Lock Velocity</div>
                    <div className="text-[10px] text-slate-500 font-normal">Fixed air velocity</div>
                  </button>
                </div>

                {/* Sub-inputs based on mode */}
                {rectLockMode === 'auto' && (
                  <div className="p-3 bg-blue-50/50 border border-blue-200 rounded text-xs text-blue-950">
                    <span className="font-bold">No dimension locks active:</span> EndyFlowCalc automatically calculated the most aerodynamic, compact rectangular size ({widthMm} × {heightMm} mm) with an optimal aspect ratio of {aspectRatio}:1 for lowest sheet metal fabrication cost.
                  </div>
                )}

                {rectLockMode === 'manual' && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">Custom Width (W)</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="25"
                          value={manualWidthMm}
                          onChange={(e) => setManualWidthMm(parseFloat(e.target.value) || 500)}
                          className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                        />
                        <span className="text-xs text-slate-500">mm</span>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">Custom Height (H)</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="25"
                          value={manualHeightMm}
                          onChange={(e) => setManualHeightMm(parseFloat(e.target.value) || 300)}
                          className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                        />
                        <span className="text-xs text-slate-500">mm</span>
                      </div>
                    </div>
                  </div>
                )}

                {rectLockMode === 'height' && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      Fixed Duct Height (Vertical Void Limit)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="100"
                        max="2000"
                        step="25"
                        value={fixedHeightMm}
                        onChange={(e) => setFixedHeightMm(parseFloat(e.target.value) || 250)}
                        className="flex-1 bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                      />
                      <span className="text-xs text-slate-500 font-mono">mm</span>
                    </div>
                  </div>
                )}

                {rectLockMode === 'width' && (
                  <div>
                    <label className="text-xs font-medium text-slate-700 block mb-1">
                      Fixed Duct Width (Shaft / Wall Limit)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="100"
                        max="3000"
                        step="25"
                        value={fixedWidthMm}
                        onChange={(e) => setFixedWidthMm(parseFloat(e.target.value) || 500)}
                        className="flex-1 bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                      />
                      <span className="text-xs text-slate-500 font-mono">mm</span>
                    </div>
                  </div>
                )}

                {rectLockMode === 'aspectRatio' && (
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                      <span>Target Aspect Ratio (W : H)</span>
                      <span className="font-mono text-slate-500">{targetAspectRatio.toFixed(1)} : 1</span>
                    </div>
                    <input
                      type="range"
                      min="1.0"
                      max="4.0"
                      step="0.1"
                      value={targetAspectRatio}
                      onChange={(e) => setTargetAspectRatio(parseFloat(e.target.value))}
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                  </div>
                )}

                {/* Aspect Ratio Warning if > 4:1 */}
                {aspectRatio > 4.0 && (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 text-xs text-amber-800 rounded">
                    Aspect Ratio is {aspectRatio}:1. ASHRAE recommends keeping aspect ratios below 4:1 to minimize sheet metal flexure and duct breakout noise.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Aerodynamic Results, Velocity Compliance & Accessories (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Sizing & Aerodynamic Results Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              Calculation Output &amp; ASHRAE Aerodynamics
            </h2>

            {/* Sizing Summary Header Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-lg border border-slate-200 mb-4">
              <div>
                <div className="text-[11px] text-slate-500 uppercase tracking-wider">Dimensions</div>
                <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {shape === 'round' ? `Ø ${nearestStdDiaMm} mm` : `${widthMm} × ${heightMm} mm`}
                </div>
                <div className="text-[11px] text-slate-500">
                  {shape === 'round' ? `${Units.mmToInch(nearestStdDiaMm).toFixed(1)}" Dia` : `${Units.mmToInch(widthMm).toFixed(0)}" × ${Units.mmToInch(heightMm).toFixed(0)}"`}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 uppercase tracking-wider">Air Velocity</div>
                <div className={`text-base font-bold font-mono mt-0.5 ${isVelocityExceeded ? 'text-amber-600' : 'text-slate-900'}`}>
                  {aerodynamicResult.velocityMs.toFixed(2)} m/s
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {Math.round(Units.msToFpm(aerodynamicResult.velocityMs)).toLocaleString()} FPM
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 uppercase tracking-wider">Unit Friction</div>
                <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {aerodynamicResult.unitFrictionPaM.toFixed(2)} Pa/m
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {Units.paMToInWg100ft(aerodynamicResult.unitFrictionPaM).toFixed(3)} in.wg/100ft
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 uppercase tracking-wider">Total Section ΔP</div>
                <div className="text-base font-bold font-mono text-blue-700 mt-0.5">
                  {aerodynamicResult.totalDp.toFixed(1)} Pa
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {Units.paToInWg(aerodynamicResult.totalDp).toFixed(3)} in.wg
                </div>
              </div>
            </div>

            {/* Velocity Limit Compliance Alert */}
            {isVelocityExceeded ? (
              <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-800 rounded-md mb-4 flex items-start gap-2">
                <span className="font-bold shrink-0">Velocity Notice:</span>
                <span>
                  Air velocity ({aerodynamicResult.velocityMs.toFixed(2)} m/s) exceeds the standard recommended limit for{' '}
                  <span className="font-semibold">{installationType}</span> installations ({velocityLimits.ductMainMaxMs} m/s). Consider enlarging duct dimensions to avoid regenerated noise.
                </span>
              </div>
            ) : (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 rounded-md mb-4 flex items-center justify-between">
                <span>Velocity is within standard comfort limits for {installationType} environments (Max {velocityLimits.ductMainMaxMs} m/s).</span>
                <span className="font-mono font-semibold">{velocityLimits.maxNoiseNC}</span>
              </div>
            )}

            {/* Detailed Aerodynamic Engineering Table */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs border-t border-slate-100 pt-3">
              <div>
                <span className="text-slate-500">Huebscher Equivalent Dia:</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{equivDiameterMm} mm</span>
              </div>
              <div>
                <span className="text-slate-500">Hydraulic Diameter (Dh):</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{hydDiameterMm} mm</span>
              </div>
              <div>
                <span className="text-slate-500">Aspect Ratio:</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{aspectRatio}:1</span>
              </div>
              <div>
                <span className="text-slate-500">Velocity Pressure (Pv):</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{aerodynamicResult.velocityPressurePa.toFixed(1)} Pa</span>
              </div>
              <div>
                <span className="text-slate-500">Reynolds Number (Re):</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{Math.round(aerodynamicResult.reynolds).toLocaleString()}</span>
              </div>
              <div>
                <span className="text-slate-500">Colebrook Friction (f):</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{aerodynamicResult.frictionFactor.toFixed(4)}</span>
              </div>
              <div>
                <span className="text-slate-500">SMACNA Sheet Gauge:</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{aerodynamicResult.boq.gauge} Ga ({aerodynamicResult.boq.thicknessMm} mm)</span>
              </div>
              <div>
                <span className="text-slate-500">Straight Sheet Metal:</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{aerodynamicResult.boq.weightKg.toFixed(1)} kg ({aerodynamicResult.boq.surfaceAreaM2.toFixed(1)} m²)</span>
              </div>
              <div>
                <span className="text-slate-500">Insulation Requirement:</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{aerodynamicResult.boq.insulationAreaM2.toFixed(1)} m²</span>
              </div>
            </div>
          </div>

          {/* Expanded Duct Accessories & Fittings Explorer */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  3. Duct Accessories, Fittings &amp; Equipment Losses
                </h2>
                <p className="text-xs text-slate-500">
                  Rectangular radius elbows use experimental geometric calculation only. Other accessories retain existing methods.
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500">Accessories Total Loss:</span>{' '}
                <span className="text-sm font-bold font-mono text-slate-900">{aerodynamicResult.fittingsTotalDp.toFixed(1)} Pa</span>
              </div>
            </div>

            {/* Input Mode Selector: ASHRAE Co vs Direct Pa */}
            <div className="flex p-1 bg-slate-100 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAccessoryInputMode('ashrae_catalog')}
                className={`flex-1 py-1.5 px-3 rounded-md transition-all cursor-pointer ${
                  accessoryInputMode === 'ashrae_catalog'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Accessory Catalog (Geometric / Co)
              </button>
              <button
                type="button"
                onClick={() => setAccessoryInputMode('direct_pa')}
                className={`flex-1 py-1.5 px-3 rounded-md transition-all cursor-pointer ${
                  accessoryInputMode === 'direct_pa'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                User-Inputted Custom Accessory (Direct ΔP in Pa)
              </button>
            </div>

            {/* MODE 1: ASHRAE COEFFICIENT CATALOG */}
            {accessoryInputMode === 'ashrae_catalog' && (
              <div className="space-y-3">
                {/* Accessory Category Filter Tabs */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1 text-xs">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'louvre', label: 'Weather Louvres' },
                    { id: 'filter', label: 'Filters' },
                    { id: 'silencer', label: 'Silencers' },
                    { id: 'terminal', label: 'Diffusers & Grilles' },
                    { id: 'damper', label: 'Dampers & VCD' },
                    { id: 'coil', label: 'Coils & Heaters' },
                    { id: 'elbow', label: 'Elbows & Bends' },
                    { id: 'flex', label: 'Flexible Ducts' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setAccessoryCategoryFilter(cat.id);
                        const firstInCat = DUCT_FITTINGS_CATALOG.find((c) => cat.id === 'all' || c.category === cat.id);
                        if (firstInCat) setFittingToAddType(firstInCat.type);
                      }}
                      className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                        accessoryCategoryFilter === cat.id
                          ? 'bg-slate-900 text-white font-medium'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Add standard fitting toolbar */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-8">
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        Select Accessory
                      </label>
                      <select
                        value={fittingToAddType}
                        onChange={(e) => setFittingToAddType(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      >
                        {filteredCatalog.filter(f => !isGeometric(f.type) || f.type === 'rect_elbow_90_radius').map((f) => (
                          <option key={f.type} value={f.type}>
                            [{f.category.toUpperCase()}] {isGeometric(f.type) ? 'Rectangular Radius Elbow — Geometric Calculation (Experimental)' : f.name + ' (ASHRAE Co = ' + f.defaultCo.toFixed(2) + ')'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="text-xs font-medium text-slate-700 block mb-1">Quantity</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={fittingQty}
                          onChange={(e) => setFittingQty(parseInt(e.target.value) || 1)}
                          className="w-16 bg-white border border-slate-300 rounded px-2 py-1.5 text-xs font-mono text-center focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddFitting}
                          disabled={isGeometric(fittingToAddType) && (geometricCo(fittingHeightMm,fittingWidthMm,fittingAirflowM3h,radiusMm,elbowAngle,vanes,airProps.kinematicViscosity) === null)}
                          className="flex-1 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded transition-colors whitespace-nowrap cursor-pointer"
                        >
                          + Add Accessory
                        </button>
                      </div>
                    </div>
                  </div>

                  {isGeometric(fittingToAddType) && (
                    <div className="border-t pt-3 space-y-2 text-xs">
                      <strong>Geometric Calculation (Experimental)</strong>
                      <label className="block">Airflow (m³/h)<input className="w-full border rounded p-1" type="number" min="1" step="any" value={fittingAirflowInput === '' ? airflowM3h : fittingAirflowInput} onChange={e=>setFittingAirflowInput(e.target.value === '' ? '0' : e.target.value)}/></label>
                      <button type="button" className="text-blue-700 underline" onClick={()=>setFittingAirflowInput('')}>Use main duct airflow</button>
                      <p>Local velocity: {fittingVelocity.toFixed(2)} m/s</p>
                      <div className="grid grid-cols-2 gap-2">
                        <label>Width B (mm)<input className="w-full border rounded p-1" type="number" min="1" value={fittingWidthInput === '' ? widthMm : fittingWidthInput} onChange={e=>setFittingWidthInput(e.target.value === '' ? '0' : e.target.value)}/></label>
                        <label>Height A (mm)<input className="w-full border rounded p-1" type="number" min="1" value={fittingHeightInput === '' ? heightMm : fittingHeightInput} onChange={e=>setFittingHeightInput(e.target.value === '' ? '0' : e.target.value)}/></label>
                      </div>
                      <button type="button" className="text-blue-700 underline" onClick={()=>{setFittingWidthInput('');setFittingHeightInput('');}}>Use main duct dimensions</button>
                      <div className="grid grid-cols-3 gap-2">
                        <label>Radius R (mm)<input className="w-full border rounded p-1" type="number" min="1" value={radiusMm} onChange={e=>setRadiusMm(Number(e.target.value))}/></label>
                        <label>Angle<select className="w-full border rounded p-1" value={elbowAngle} onChange={e=>setElbowAngle(Number(e.target.value))}>{[30,45,60,90].map(x=><option key={x} value={x}>{x}°</option>)}</select></label>
                        <label>Turning vanes<select className="w-full border rounded p-1" value={vanes} onChange={e=>setVanes(Number(e.target.value))}>{[0,1,2,3].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
                      </div>
                      {geometricCo(fittingHeightMm,fittingWidthMm,fittingAirflowM3h,radiusMm,elbowAngle,vanes,airProps.kinematicViscosity) === null ? <p className="text-red-700">Outside experimental range. Cannot add fitting.</p> : <p>Unit pressure drop: {(geometricCo(fittingHeightMm,fittingWidthMm,fittingAirflowM3h,radiusMm,elbowAngle,vanes,airProps.kinematicViscosity)!*fittingPv).toFixed(2)} Pa</p>}
                      <p>Empirical reference data; not a verified normative calculation. Vaned curves have restricted geometry and airflow ranges.</p>
                    </div>
                  )}
                  {/* Dynamic options for VCD / Flex duct */}
                  {fittingToAddType.startsWith('vcd') && (
                    <div className="pt-2 border-t border-slate-200 text-xs">
                      <div className="flex items-center justify-between font-medium text-slate-700 mb-1">
                        <span>VCD Blade Throttling Angle:</span>
                        <span className="font-mono text-blue-700 font-bold">{damperAngle}° Closed</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {[0, 15, 30, 45].map((ang) => (
                          <button
                            key={ang}
                            type="button"
                            onClick={() => setDamperAngle(ang)}
                            className={`px-3 py-1 text-xs rounded border transition-colors cursor-pointer ${
                              damperAngle === ang
                                ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {ang}° {ang === 0 ? '(Open)' : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {fittingToAddType === 'flex_duct_run' && (
                    <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-slate-700 font-medium block mb-1">Flex Length (m)</label>
                        <input
                          type="number"
                          min="0.5"
                          max="10"
                          step="0.5"
                          value={flexLengthM}
                          onChange={(e) => setFlexLengthM(parseFloat(e.target.value) || 3.0)}
                          className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="text-slate-700 font-medium block mb-1">Sag / Compression</label>
                        <select
                          value={flexSagPct}
                          onChange={(e) => setFlexSagPct(parseInt(e.target.value))}
                          className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                          <option value={0}>0% (Fully Stretched - 1.3x)</option>
                          <option value={4}>4% (Light Sag - 1.6x)</option>
                          <option value={15}>15% (Typical Job-Site - 2.4x)</option>
                          <option value={30}>30% (Severe Sag - 3.8x)</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* MODE 2: USER-INPUTTED CUSTOM ACCESSORY WITH ACTUAL PRESSURE DROP IN PA */}
            {accessoryInputMode === 'direct_pa' && (
              <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-lg space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-blue-900 text-xs">
                    Input User Custom Duct Equipment / Certified Device
                  </span>
                  <span className="text-[11px] text-blue-700 font-mono">
                    Current Duct Velocity Pressure Pv = {aerodynamicResult.velocityPressurePa.toFixed(1)} Pa
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5">
                    <label className="text-slate-700 font-medium block mb-1">
                      Accessory / Equipment Name
                    </label>
                    <input
                      type="text"
                      value={customAccessoryName}
                      onChange={(e) => setCustomAccessoryName(e.target.value)}
                      placeholder="e.g. Certified HEPA Filter Box, DX Cooling Coil"
                      className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-slate-700 font-medium block mb-1">
                      Actual Pressure Drop (Pa)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0.1"
                        step="1"
                        value={customPressureDropPa}
                        onChange={(e) => setCustomPressureDropPa(parseFloat(e.target.value) || 0)}
                        placeholder="e.g. 75"
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono text-slate-900 pr-8 focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
                      />
                      <span className="absolute right-2 top-1.5 text-[11px] font-mono text-slate-400">Pa</span>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-slate-700 font-medium block mb-1">Category</label>
                    <select
                      value={customAccessoryCategory}
                      onChange={(e) => setCustomAccessoryCategory(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="filter">Filter</option>
                      <option value="coil">Coil / Heater</option>
                      <option value="silencer">Silencer</option>
                      <option value="louvre">Louvre</option>
                      <option value="damper">Damper</option>
                      <option value="terminal">Diffuser</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-slate-700 font-medium block mb-1">Qty</label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={customAccessoryQty}
                      onChange={(e) => setCustomAccessoryQty(parseInt(e.target.value) || 1)}
                      className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-xs font-mono text-center focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-blue-100">
                  <div className="text-[11px] text-slate-600">
                    Calculated equivalent ASHRAE coefficient:{' '}
                    <span className="font-mono font-bold text-blue-800">
                      Co = {(aerodynamicResult.velocityPressurePa > 0 ? customPressureDropPa / aerodynamicResult.velocityPressurePa : 0).toFixed(2)}
                    </span>{' '}
                    (Total loss: {(customPressureDropPa * customAccessoryQty).toFixed(1)} Pa)
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomFitting}
                    className="px-4 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded transition-colors shadow-xs cursor-pointer"
                  >
                    + Add Direct Pa Accessory
                  </button>
                </div>
              </div>
            )}

            {/* List of active fittings & accessories */}
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {aerodynamicResult.fittings.map((fit) => (
                <div
                  key={fit.id}
                  className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs hover:bg-slate-100 transition-colors"
                >
                  <div className="flex-1 pr-3">
                    <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <span>{fit.quantity}× {fit.name}</span>
                      {fit.category && (
                        <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-200 px-1.5 py-0.2 rounded">
                          {fit.category}
                        </span>
                      )}
                      {fit.lossMethod === 'direct_pressure_drop' ? (
                        <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.2 rounded border border-blue-200">
                          Direct Pa Input
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                          {isGeometric(fit.type) ? 'Geometric (Experimental)' : 'ASHRAE Co'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {fit.lossMethod === 'direct_pressure_drop' && fit.directPressureDropPa !== undefined ? (
                        <span>
                          Input ΔP = {fit.directPressureDropPa.toFixed(1)} Pa each · Equiv ASHRAE Co = {fit.calculatedLossCo.toFixed(2)}
                        </span>
                      ) : (
                        <span>
                          {isGeometric(fit.type) ? (Number.isFinite(fit.pressureDropPa) ? `W=${fit.fittingWidthMm ?? widthMm} × H=${fit.fittingHeightMm ?? heightMm} mm · Q=${fit.fittingAirflowM3h ?? airflowM3h} m³/h · R=${fit.radiusMm} mm · ${fit.elbowAngle}° · ${fit.vanes} vanes · Co=${fit.calculatedLossCo.toFixed(4)}` : 'Outside experimental range — remove or resize fitting') : `ASHRAE Co = ${fit.calculatedLossCo.toFixed(2)} · (Co × Pv = ${(fit.calculatedLossCo * aerodynamicResult.velocityPressurePa).toFixed(1)} Pa each)`}
                        </span>
                      )}
                      {fit.damperAngleDeg !== undefined && ` · ${fit.damperAngleDeg}° Blade Angle`}
                      {fit.flexCompressionPct !== undefined && ` · ${fit.flexCompressionPct}% Compression Sag`}
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    <div>
                      <div className="font-mono font-bold text-slate-900">{fit.pressureDropPa.toFixed(1)} Pa</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {Units.paToInWg(fit.pressureDropPa).toFixed(3)} in.wg
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveFitting(fit.id)}
                      className="text-slate-400 hover:text-red-600 transition-colors px-1 cursor-pointer"
                      title="Remove fitting"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

