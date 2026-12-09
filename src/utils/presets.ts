/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DuctSection, PipeSection, DuctFittingEntry, PipeFittingEntry } from '../types/hvac';
import { calculateEquivalentDiameter, calculateDuctSheetWeight, calculateFrictionFactor, calculateDarcyWeisbachPipe, getAirProperties } from './fluidMechanics';
import { DUCT_FITTINGS_CATALOG, PIPE_FITTINGS_CATALOG } from './fittingCatalog';

export function createCommercialOfficeDuctNetwork(): DuctSection[] {
  const air = getAirProperties(20);

  const makeFitting = (type: string, qty: number, options?: { damperAngleDeg?: number; flexCompressionPct?: number; flexLengthM?: number }): DuctFittingEntry | null => {
    const def = DUCT_FITTINGS_CATALOG.find((f) => f.type === type);
    if (!def) { console.warn('[JFlow] Missing sample duct fitting:', type); return null; }
    let co = def.defaultCo;
    if (type.startsWith('vcd')) {
      const angle = options?.damperAngleDeg ?? 0;
      if (angle === 15) co = type.includes('opposed') ? 0.52 : 0.85;
      else if (angle === 30) co = type.includes('opposed') ? 1.80 : 3.20;
      else if (angle === 45) co = type.includes('opposed') ? 6.40 : 12.0;
    }
    return {
      id: Math.random().toString(36).substring(2, 9),
      type: type as any,
      name: def.name,
      quantity: qty,
      damperAngleDeg: options?.damperAngleDeg,
      flexLengthM: options?.flexLengthM,
      flexCompressionPct: options?.flexCompressionPct,
      calculatedLossCo: co,
      pressureDropPa: 0,
    };
  };

  const sectionsData = [
    {
      name: 'AHU-01 Discharge Header (Main Trunk)',
      airflowM3h: 5200,
      shape: 'rectangular' as const,
      widthMm: 700,
      heightMm: 400,
      lengthM: 12.0,
      fittings: [
        makeFitting('rect_elbow_90_vanes', 1),
        makeFitting('fire_damper_multiblade', 1),
        makeFitting('sound_attenuator', 1),
      ],
    },
    {
      name: 'Level 2 Distribution Trunk (Zone A)',
      airflowM3h: 3600,
      shape: 'rectangular' as const,
      widthMm: 550,
      heightMm: 350,
      lengthM: 18.0,
      fittings: [
        makeFitting('tee_90_branch', 1),
        makeFitting('vcd_opposed_blade', 1, { damperAngleDeg: 15 }),
        makeFitting('rect_elbow_90_vanes', 2),
      ],
    },
    {
      name: 'Open Plan Office Branch Header',
      airflowM3h: 1800,
      shape: 'rectangular' as const,
      widthMm: 400,
      heightMm: 250,
      lengthM: 14.0,
      fittings: [
        makeFitting('wye_45_branch', 1),
        makeFitting('fire_damper_curtain_b', 1),
        makeFitting('rect_elbow_45', 2),
      ],
    },
    {
      name: 'VAV Runout to Perimeter Offices',
      airflowM3h: 750,
      shape: 'round' as const,
      widthMm: 250,
      heightMm: 250,
      diameterMm: 250,
      lengthM: 8.5,
      fittings: [
        makeFitting('transition_contraction', 1),
        makeFitting('elbow_90_smooth_r15', 2),
      ],
    },
    {
      name: 'Diffuser Final Runout (Acoustic Flex)',
      airflowM3h: 300,
      shape: 'round' as const,
      widthMm: 160,
      heightMm: 160,
      diameterMm: 160,
      lengthM: 3.0,
      fittings: [
        makeFitting('flex_duct_run', 1, { flexLengthM: 3.0, flexCompressionPct: 15 }),
        makeFitting('flex_bend_90', 1),
        makeFitting('grille_diffuser', 1),
      ],
    },
  ];

  let cumulativePa = 0;
  return sectionsData.map((sec, idx) => {
    const isRound = sec.shape === 'round';
    const dim1 = isRound ? (sec.diameterMm ?? 250) : sec.widthMm;
    const dim2 = isRound ? 0 : sec.heightMm;
    const roughnessMm = 0.09;

    const areaM2 = isRound
      ? (Math.PI * Math.pow(dim1 / 1000, 2)) / 4
      : (sec.widthMm * sec.heightMm) / 1000000;

    const flowM3s = sec.airflowM3h / 3600;
    const vel = flowM3s / areaM2;
    const pv = 0.5 * air.density * vel * vel;

    const equivDMm = isRound ? dim1 : calculateEquivalentDiameter(sec.widthMm / 1000, sec.heightMm / 1000) * 1000;
    const hydrDMm = isRound ? dim1 : (2 * sec.widthMm * sec.heightMm) / (sec.widthMm + sec.heightMm);

    const re = (vel * (equivDMm / 1000)) / air.kinematicViscosity;
    const f = calculateFrictionFactor(re, roughnessMm / 1000, equivDMm / 1000);
    const unitFriction = f * (1 / (equivDMm / 1000)) * pv;
    const straightDp = unitFriction * sec.lengthM;

    let fitDp = 0;
    const updatedFittings = sec.fittings.filter((fit): fit is DuctFittingEntry => fit !== null).map((fit) => {
      let loss = fit.calculatedLossCo * pv * fit.quantity;
      if (fit.type === 'flex_duct_run') {
        const comp = fit.flexCompressionPct ?? 15;
        const compMultiplier = comp === 30 ? 3.8 : comp === 15 ? 2.4 : comp === 4 ? 1.6 : 1.3;
        loss = 2.0 * compMultiplier * (fit.flexLengthM ?? 3.0);
      }
      fitDp += loss;
      return { ...fit, pressureDropPa: loss };
    });

    const totalSectionDp = straightDp + fitDp;
    cumulativePa += totalSectionDp;

    const boq = calculateDuctSheetWeight(sec.shape, dim1, dim2, sec.lengthM);

    return {
      id: `duct-sec-${idx + 1}`,
      name: sec.name,
      airflowM3h: sec.airflowM3h,
      shape: sec.shape,
      diameterMm: isRound ? dim1 : Math.round(equivDMm),
      widthMm: sec.widthMm,
      heightMm: sec.heightMm,
      equivalentDiameterMm: Math.round(equivDMm),
      hydraulicDiameterMm: Math.round(hydrDMm),
      aspectRatio: isRound ? 1.0 : Number((Math.max(sec.widthMm, sec.heightMm) / Math.min(sec.widthMm, sec.heightMm)).toFixed(2)),
      lengthM: sec.lengthM,
      material: 'galvanized_steel',
      roughnessMm,
      velocityMs: vel,
      velocityPressurePa: pv,
      reynoldsNumber: re,
      frictionFactor: f,
      unitFrictionRatePaM: unitFriction,
      straightPressureDropPa: straightDp,
      fittings: updatedFittings,
      fittingsPressureDropPa: fitDp,
      totalPressureDropPa: totalSectionDp,
      cumulativePressureDropPa: cumulativePa,
      sheetGaugeGa: boq.gauge,
      sheetThicknessMm: boq.thicknessMm,
      surfaceAreaM2: boq.surfaceAreaM2,
      sheetWeightKg: boq.weightKg,
      insulationAreaM2: boq.insulationAreaM2,
    };
  });
}

export function createHospitalChilledWaterNetwork(): PipeSection[] {
  const waterTempC = 6.0; // 6°C Chilled Water

  const makeFitting = (type: string, qty: number): PipeFittingEntry => {
    const def = PIPE_FITTINGS_CATALOG.find((f) => f.type === type)!;
    return {
      id: Math.random().toString(36).substring(2, 9),
      type: type as any,
      name: def.name,
      quantity: qty,
      calculatedK: def.defaultK,
      pressureDropPa: 0,
      headLossM: 0,
    };
  };

  const sectionsData = [
    {
      name: 'Chiller Plant Primary Header (Supply)',
      flowRateM3h: 65.0,
      nominalSize: 'DN125 (5")',
      outerDiameterMm: 141.3,
      innerDiameterMm: 128.2,
      wallThicknessMm: 6.55,
      lengthM: 25.0,
      fittings: [
        makeFitting('butterfly_valve', 2),
        makeFitting('y_strainer_clean', 1),
        makeFitting('elbow_90_long_radius', 3),
      ],
    },
    {
      name: 'Main Building Vertical Riser',
      flowRateM3h: 42.0,
      nominalSize: 'DN100 (4")',
      outerDiameterMm: 114.3,
      innerDiameterMm: 102.3,
      wallThicknessMm: 6.02,
      lengthM: 32.0,
      fittings: [
        makeFitting('gate_valve_open', 1),
        makeFitting('swing_check_valve', 1),
        makeFitting('elbow_90_long_radius', 2),
      ],
    },
    {
      name: 'Floor 3 Operating Theatre Branch Header',
      flowRateM3h: 22.0,
      nominalSize: 'DN65 (2-1/2")',
      outerDiameterMm: 73.0,
      innerDiameterMm: 62.7,
      wallThicknessMm: 5.16,
      lengthM: 20.0,
      fittings: [
        makeFitting('tee_branch', 1),
        makeFitting('butterfly_valve', 1),
        makeFitting('elbow_90_standard', 4),
      ],
    },
    {
      name: 'AHU-OT Cooling Coil Runout & Control Set',
      flowRateM3h: 8.5,
      nominalSize: 'DN50 (2")',
      outerDiameterMm: 60.3,
      innerDiameterMm: 52.5,
      wallThicknessMm: 3.91,
      lengthM: 12.0,
      fittings: [
        makeFitting('balancing_valve', 1),
        makeFitting('y_strainer_clean', 1),
        makeFitting('ball_valve_full', 2),
        makeFitting('elbow_90_standard', 2),
      ],
    },
  ];

  let cumulativeHeadM = 0;
  return sectionsData.map((sec, idx) => {
    const roughnessMm = 0.045; // Carbon steel
    const hyd = calculateDarcyWeisbachPipe(sec.flowRateM3h, sec.innerDiameterMm, sec.lengthM, roughnessMm, waterTempC);

    let fittingsHeadLoss = 0;
    let fittingsPressureDrop = 0;
    const updatedFittings = sec.fittings.map((fit) => {
      const hMinor = fit.calculatedK * hyd.velocityHeadM * fit.quantity;
      const dpMinor = hMinor * 999.8 * 9.80665;
      fittingsHeadLoss += hMinor;
      fittingsPressureDrop += dpMinor;
      return {
        ...fit,
        headLossM: hMinor,
        pressureDropPa: dpMinor,
      };
    });

    const totalHeadLoss = hyd.headLossM + fittingsHeadLoss;
    const totalDp = hyd.pressureDropPa + fittingsPressureDrop;
    cumulativeHeadM += totalHeadLoss;

    // Weight and insulation
    const pipeOuterCircumference = Math.PI * (sec.outerDiameterMm / 1000);
    const insulationAreaM2 = pipeOuterCircumference * sec.lengthM * 1.1; // with fitting allowance
    const waterVolumeM3 = (Math.PI * Math.pow(sec.innerDiameterMm / 1000, 2) / 4) * sec.lengthM;
    const waterWeightKg = waterVolumeM3 * 1000;
    const emptyWeightKg = 15.0 * sec.lengthM; // representative empty weight

    return {
      id: `pipe-sec-${idx + 1}`,
      name: sec.name,
      flowRateM3h: sec.flowRateM3h,
      nominalSize: sec.nominalSize,
      innerDiameterMm: sec.innerDiameterMm,
      outerDiameterMm: sec.outerDiameterMm,
      wallThicknessMm: sec.wallThicknessMm,
      lengthM: sec.lengthM,
      material: 'carbon_steel_sch40',
      roughnessMm,
      waterTempC,
      velocityMs: hyd.velocityMs,
      velocityHeadM: hyd.velocityHeadM,
      reynoldsNumber: hyd.reynolds,
      frictionFactor: hyd.frictionFactor,
      unitHeadLossMM: hyd.unitHeadLossMM,
      unitPressureDropPaM: hyd.unitPressureDropPaM,
      straightPressureDropPa: hyd.pressureDropPa,
      straightHeadLossM: hyd.headLossM,
      fittings: updatedFittings,
      fittingsPressureDropPa: fittingsPressureDrop,
      fittingsHeadLossM: fittingsHeadLoss,
      totalPressureDropPa: totalDp,
      totalHeadLossM: totalHeadLoss,
      cumulativeHeadLossM: cumulativeHeadM,
      pipeWeightEmptyKg: emptyWeightKg,
      pipeWeightFilledKg: emptyWeightKg + waterWeightKg,
      insulationAreaM2,
    };
  });
}
