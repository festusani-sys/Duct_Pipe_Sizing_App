/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { UnitSystem, InstallationType, DuctSection, PipeSection, SystemMedium, ProjectSettings } from '../types/hvac';
import { Units, G_ACCELERATION } from '../utils/fluidMechanics';
import { DUCT_FITTINGS_CATALOG, PIPE_FITTINGS_CATALOG } from '../utils/fittingCatalog';
import { createCommercialOfficeDuctNetwork, createHospitalChilledWaterNetwork } from '../utils/presets';
import { NetworkDiagramViewer } from './NetworkDiagramViewer';

interface NetworkBuilderTabProps {
  language?: 'en' | 'pt-BR';
  unitSystem: UnitSystem;
  installationType: InstallationType;
  ductSections: DuctSection[];
  setDuctSections: React.Dispatch<React.SetStateAction<DuctSection[]>>;
  pipeSections: PipeSection[];
  setPipeSections: React.Dispatch<React.SetStateAction<PipeSection[]>>;
  projectSettings?: ProjectSettings;
  onGoToBoq: () => void;
}

export const NetworkBuilderTab: React.FC<NetworkBuilderTabProps> = ({ language = 'en',
  unitSystem,
  installationType,
  ductSections,
  setDuctSections,
  pipeSections,
  setPipeSections,
  projectSettings,
  onGoToBoq,
}) => {
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  const activeSettings: ProjectSettings = projectSettings || {
    projectName: 'EndyFlow HVAC & Hydronic Network',
    designerName: 'Lead Mechanical Engineer, PE',
    installationType,
    unitSystem,
    targetDuctFrictionPaM: 0.82,
    maxDuctVelocityMs: 7.5,
    maxPipeVelocityMs: 2.1,
    waterTempC: 6.0,
    fanEfficiencyPct: 65,
    pumpEfficiencyPct: 70,
    currencySymbol: '$',
    ductSteelCostPerKg: 4.80,
    ductInsulationCostPerM2: 14.50,
    ductLaborCostPerM2: 18.00,
    pipeCostPerM: {},
    pipeLaborCostPerM: 22.00,
  };
  const [activeMedium, setActiveMedium] = useState<SystemMedium>('air');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);

  // Quick fitting add state for selected duct section
  const [quickFittingType, setQuickFittingType] = useState<string>('elbow_90_smooth_r15');
  const [quickFittingQty, setQuickFittingQty] = useState<number>(1);
  const [quickDuctMode, setQuickDuctMode] = useState<'catalog' | 'direct_pa'>('catalog');
  const [quickCustomName, setQuickCustomName] = useState<string>('Custom Filter / Coil Unit');
  const [quickCustomPa, setQuickCustomPa] = useState<number>(50.0);

  // Quick fitting add state for selected pipe section
  const [quickPipeMode, setQuickPipeMode] = useState<'catalog' | 'custom_k' | 'direct_loss'>('catalog');
  const [quickPipeFittingType, setQuickPipeFittingType] = useState<string>('gate_valve_open');
  const [quickPipeCustomName, setQuickPipeCustomName] = useState<string>('Plate Heat Exchanger');
  const [quickPipeCustomK, setQuickPipeCustomK] = useState<number>(3.0);
  const [quickPipeDirectLoss, setQuickPipeDirectLoss] = useState<number>(15.0);
  const [quickPipeDirectUnit, setQuickPipeDirectUnit] = useState<'kPa' | 'Pa'>('kPa');

  // Recalculate cumulative pressure drop for duct sections
  const updateDuctSections = (newSections: DuctSection[]) => {
    let cum = 0;
    const recalculated = newSections.map((sec) => {
      cum += sec.totalPressureDropPa;
      return { ...sec, cumulativePressureDropPa: cum };
    });
    setDuctSections(recalculated);
  };

  // Recalculate cumulative head loss for pipe sections
  const updatePipeSections = (newSections: PipeSection[]) => {
    let cum = 0;
    const recalculated = newSections.map((sec) => {
      cum += sec.totalHeadLossM;
      return { ...sec, cumulativeHeadLossM: cum };
    });
    setPipeSections(recalculated);
  };

  // Preset loaders
  const handleLoadOfficePreset = () => {
    setDuctSections(createCommercialOfficeDuctNetwork());
  };

  const handleLoadHospitalPipePreset = () => {
    setPipeSections(createHospitalChilledWaterNetwork());
  };

  // Section manipulation
  const handleDeleteDuctSection = (id: string) => {
    updateDuctSections(ductSections.filter((s) => s.id !== id));
  };

  const handleDeletePipeSection = (id: string) => {
    updatePipeSections(pipeSections.filter((s) => s.id !== id));
  };

  const handleMoveDuct = (idx: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= ductSections.length) return;
    const copy = [...ductSections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    updateDuctSections(copy);
  };

  const handleMovePipe = (idx: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= pipeSections.length) return;
    const copy = [...pipeSections];
    const [moved] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, moved);
    updatePipeSections(copy);
  };

  // System KPI calculations
  // Ductwork Fan Sizing:
  const totalDuctStaticPa = ductSections.reduce((acc, s) => acc + s.totalPressureDropPa, 0);
  const maxDuctAirflowM3h = ductSections.reduce((max, s) => Math.max(max, s.airflowM3h), 0);
  const fanEfficiency = 0.65; // 65% standard mechanical efficiency
  const fanAirflowM3s = maxDuctAirflowM3h / 3600;
  const fanPowerKw = (fanAirflowM3s * totalDuctStaticPa) / (fanEfficiency * 1000);
  const totalDuctWeightKg = ductSections.reduce((acc, s) => acc + s.sheetWeightKg, 0);

  // Hydronic Pump Sizing:
  const totalPipeHeadM = pipeSections.reduce((acc, s) => acc + s.totalHeadLossM, 0);
  const maxPipeFlowM3h = pipeSections.reduce((max, s) => Math.max(max, s.flowRateM3h), 0);
  const pumpEfficiency = 0.70; // 70% standard pump efficiency
  const pumpFlowM3s = maxPipeFlowM3h / 3600;
  const waterDensity = 998.0; // approx
  const pumpPowerKw = (waterDensity * G_ACCELERATION * pumpFlowM3s * totalPipeHeadM) / (pumpEfficiency * 1000);
  const totalPipeLengthM = pipeSections.reduce((acc, s) => acc + s.lengthM, 0);

  // Add fitting to selected duct section (supports both ASHRAE Co and Direct Pa)
  const handleAddFittingToDuctSection = (secId: string) => {
    const targetSec = ductSections.find((s) => s.id === secId);
    if (!targetSec) return;

    const pv = targetSec.velocityPressurePa;
    let addedLoss = 0;
    let newFit: any;

    if (quickDuctMode === 'direct_pa') {
      if (quickCustomPa <= 0 || !quickCustomName.trim()) return;
      addedLoss = quickCustomPa * quickFittingQty;
      const equivCo = pv > 0 ? Number((quickCustomPa / pv).toFixed(2)) : 1.0;
      newFit = {
        id: Math.random().toString(36).substring(2, 9),
        type: 'custom_user_accessory',
        name: quickCustomName.trim(),
        quantity: quickFittingQty,
        lossMethod: 'direct_pressure_drop',
        directPressureDropPa: quickCustomPa,
        calculatedLossCo: equivCo,
        pressureDropPa: addedLoss,
      };
    } else {
      const def = DUCT_FITTINGS_CATALOG.find((f) => f.type === quickFittingType);
      if (!def) return;
      addedLoss = def.defaultCo * pv * quickFittingQty;
      newFit = {
        id: Math.random().toString(36).substring(2, 9),
        type: def.type as any,
        name: def.name,
        quantity: quickFittingQty,
        lossMethod: 'ashrae_coefficient',
        calculatedLossCo: def.defaultCo,
        pressureDropPa: addedLoss,
      };
    }

    const updated = ductSections.map((sec) => {
      if (sec.id !== secId) return sec;
      const updatedFittings = [...sec.fittings, newFit];
      const newFitDp = sec.fittingsPressureDropPa + addedLoss;
      const newTotalDp = sec.straightPressureDropPa + newFitDp;
      return {
        ...sec,
        fittings: updatedFittings,
        fittingsPressureDropPa: newFitDp,
        totalPressureDropPa: newTotalDp,
      };
    });

    updateDuctSections(updated);
  };

  // Add fitting to selected pipe section
  const handleAddFittingToPipeSection = (secId: string) => {
    const targetSec = pipeSections.find((s) => s.id === secId);
    if (!targetSec) return;

    const vHead = targetSec.velocityHeadM;
    let addedHead = 0;
    let addedDp = 0;
    let newFit: any;

    if (quickPipeMode === 'custom_k') {
      if (!quickPipeCustomName.trim() || quickPipeCustomK <= 0) return;
      addedHead = quickPipeCustomK * vHead * quickFittingQty;
      addedDp = addedHead * 998 * G_ACCELERATION;
      newFit = {
        id: Math.random().toString(36).substring(2, 9),
        type: 'custom_user_fitting',
        name: quickPipeCustomName.trim(),
        quantity: quickFittingQty,
        lossMethod: 'k_factor',
        customK: quickPipeCustomK,
        calculatedK: quickPipeCustomK,
        headLossM: addedHead,
        pressureDropPa: addedDp,
      };
    } else if (quickPipeMode === 'direct_loss') {
      if (!quickPipeCustomName.trim() || quickPipeDirectLoss <= 0) return;
      const unitPa = quickPipeDirectUnit === 'kPa' ? quickPipeDirectLoss * 1000 : quickPipeDirectLoss;
      addedDp = unitPa * quickFittingQty;
      addedHead = addedDp / (998 * G_ACCELERATION);
      const equivK = vHead > 0 ? (addedHead / quickFittingQty) / vHead : 1.0;
      newFit = {
        id: Math.random().toString(36).substring(2, 9),
        type: 'custom_user_fitting',
        name: quickPipeCustomName.trim(),
        quantity: quickFittingQty,
        lossMethod: 'direct_loss',
        inputLossUnit: quickPipeDirectUnit,
        directLossValue: quickPipeDirectLoss,
        calculatedK: equivK,
        headLossM: addedHead,
        pressureDropPa: addedDp,
      };
    } else {
      const def = PIPE_FITTINGS_CATALOG.find((f) => f.type === quickPipeFittingType);
      if (!def) return;
      addedHead = def.defaultK * vHead * quickFittingQty;
      addedDp = addedHead * 998 * G_ACCELERATION;
      newFit = {
        id: Math.random().toString(36).substring(2, 9),
        type: def.type as any,
        name: def.name,
        quantity: quickFittingQty,
        lossMethod: 'k_factor',
        calculatedK: def.defaultK,
        headLossM: addedHead,
        pressureDropPa: addedDp,
      };
    }

    const updated = pipeSections.map((sec) => {
      if (sec.id !== secId) return sec;
      const updatedFittings = [...sec.fittings, newFit];
      const newFitHead = sec.fittingsHeadLossM + addedHead;
      const newFitDp = sec.fittingsPressureDropPa + addedDp;
      const newTotalHead = sec.straightHeadLossM + newFitHead;
      const newTotalDp = sec.straightPressureDropPa + newFitDp;
      return {
        ...sec,
        fittings: updatedFittings,
        fittingsHeadLossM: newFitHead,
        fittingsPressureDropPa: newFitDp,
        totalHeadLossM: newTotalHead,
        totalPressureDropPa: newTotalDp,
      };
    });

    updatePipeSections(updated);
  };

  const handleRemoveFittingFromPipeSection = (secId: string, fitId: string) => {
    const updated = pipeSections.map((sec) => {
      if (sec.id !== secId) return sec;
      const fitToRemove = sec.fittings.find((f) => f.id === fitId);
      if (!fitToRemove) return sec;
      const updatedFittings = sec.fittings.filter((f) => f.id !== fitId);
      const newFitHead = Math.max(0, sec.fittingsHeadLossM - fitToRemove.headLossM);
      const newFitDp = Math.max(0, sec.fittingsPressureDropPa - fitToRemove.pressureDropPa);
      const newTotalHead = sec.straightHeadLossM + newFitHead;
      const newTotalDp = sec.straightPressureDropPa + newFitDp;
      return {
        ...sec,
        fittings: updatedFittings,
        fittingsHeadLossM: newFitHead,
        fittingsPressureDropPa: newFitDp,
        totalHeadLossM: newTotalHead,
        totalPressureDropPa: newTotalDp,
      };
    });
    updatePipeSections(updated);
  };

  const handleRemoveFittingFromDuctSection = (secId: string, fitId: string) => {
    const updated = ductSections.map((sec) => {
      if (sec.id !== secId) return sec;
      const fitToRemove = sec.fittings.find((f) => f.id === fitId);
      if (!fitToRemove) return sec;
      const updatedFittings = sec.fittings.filter((f) => f.id !== fitId);
      const newFitDp = Math.max(0, sec.fittingsPressureDropPa - fitToRemove.pressureDropPa);
      const newTotalDp = sec.straightPressureDropPa + newFitDp;
      return {
        ...sec,
        fittings: updatedFittings,
        fittingsPressureDropPa: newFitDp,
        totalPressureDropPa: newTotalDp,
      };
    });
    updateDuctSections(updated);
  };

  return (
    <div className="space-y-6">
      {/* Network Type Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => {
                setActiveMedium('air');
                setSelectedSectionId(null);
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                activeMedium === 'air'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tr("HVAC Air Duct Network","Rede de dutos HVAC")} ({ductSections.length} {tr("Sections","trechos")})
            </button>
            <button
              onClick={() => {
                setActiveMedium('water');
                setSelectedSectionId(null);
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                activeMedium === 'water'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tr("Hydronic Piping Network","Rede de tubulações hidráulicas")} ({pipeSections.length} {tr("Sections","trechos")})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeMedium === 'air' ? (
              <button
                onClick={handleLoadOfficePreset}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 transition-colors"
              >
                {tr("Load Office AHU Network Preset", "Carregar rede de exemplo de UTA comercial")}
              </button>
            ) : (
              <button
                onClick={handleLoadHospitalPipePreset}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded border border-slate-300 transition-colors"
              >
                {tr("Load Hospital Chilled Water Preset", "Carregar exemplo de água gelada hospitalar")}
              </button>
            )}
            <button
              onClick={onGoToBoq}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded transition-colors shadow-xs"
            >
              {tr("View BOQ Bill of Quantities →", "Ver lista de quantitativos →")}
            </button>
          </div>
        </div>
      </div>

      {/* Network Header KPI Panel */}
      {activeMedium === 'air' ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Total Static Pressure", "Pressão estática total")}</div>
            <div className="text-xl font-bold font-mono text-blue-700 mt-1">
              {totalDuctStaticPa.toFixed(0)} Pa
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {Units.paToInWg(totalDuctStaticPa).toFixed(3)} in.wg
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Peak Airflow Handled", "Vazão máxima de ar")}</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {maxDuctAirflowM3h.toLocaleString()} m³/h
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {Math.round(Units.m3hToCfm(maxDuctAirflowM3h)).toLocaleString()} CFM
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Fan Motor Requirement", "Potência requerida do ventilador")}</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {fanPowerKw.toFixed(2)} kW
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {(fanPowerKw * 1.341).toFixed(2)} BHP (@ 65% η)
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Sheet Metal Tonnage", "Massa de chapas metálicas")}</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {Math.round(totalDuctWeightKg).toLocaleString()} kg
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {(totalDuctWeightKg / 1000).toFixed(2)} Metric Tons
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Total Dynamic Head", "Altura manométrica total")}</div>
            <div className="text-xl font-bold font-mono text-blue-700 mt-1">
              {totalPipeHeadM.toFixed(2)} m hd
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {(totalPipeHeadM * 3.28084).toFixed(1)} ft hd
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Max Loop Flow Rate", "Vazão máxima do circuito")}</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {maxPipeFlowM3h.toFixed(1)} m³/h
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {Units.m3hToGpm(maxPipeFlowM3h).toFixed(1)} GPM
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Pump Motor Requirement", "Potência requerida da bomba")}</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {pumpPowerKw.toFixed(2)} kW
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {(pumpPowerKw * 1.341).toFixed(2)} HP (@ 70% η)
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Total Piping Run", "Comprimento total da tubulação")}</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">
              {totalPipeLengthM.toFixed(1)} m
            </div>
            <div className="text-xs text-slate-500 font-mono">
              {(totalPipeLengthM * 3.28084).toFixed(0)} linear ft
            </div>
          </div>
        </div>
      )}

      {/* Interactive Network Schematic Diagram Viewer with PDF & CAD Export */}
      <NetworkDiagramViewer
        sections={activeMedium === 'air' ? ductSections : pipeSections}
        medium={activeMedium}
        unitSystem={unitSystem}
        settings={activeSettings}
        selectedSectionId={selectedSectionId}
        onSelectSection={setSelectedSectionId}
      />

      {/* Sections List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            Critical Path &amp; Section Hierarchy
          </h2>
          <span className="text-xs text-slate-500">
            {activeMedium === 'air'
              ? `${ductSections.length} Duct Runs Analyzed`
              : `${pipeSections.length} Hydronic Runs Analyzed`}
          </span>
        </div>

        {activeMedium === 'air' ? (
          <div className="space-y-3">
            {ductSections.length === 0 ? (
              <div className="p-8 text-center bg-white border border-slate-200 rounded-lg">
                <p className="text-sm text-slate-600">{tr("No duct sections in current network.", "Nenhum trecho de duto na rede atual.")}</p>
                <button
                  onClick={handleLoadOfficePreset}
                  className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-md"
                >
                  {tr("Load Office AHU Network Preset", "Carregar rede de exemplo de UTA comercial")}
                </button>
              </div>
            ) : (
              ductSections.map((sec, idx) => {
                const isSelected = selectedSectionId === sec.id;
                return (
                  <div
                    key={sec.id}
                    className={`bg-white border rounded-lg p-4 transition-all ${
                      isSelected ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {/* Section Identification */}
                      <div className="flex items-start gap-3">
                        <div className="w-7 h-7 rounded bg-slate-900 text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{sec.name}</h3>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-0.5">
                            <span className="font-mono font-medium text-slate-700">
                              {sec.shape === 'round' ? `Ø${sec.diameterMm} mm` : `${sec.widthMm} × ${sec.heightMm} mm`}
                            </span>
                            <span>·</span>
                            <span>{sec.airflowM3h.toLocaleString()} m³/h</span>
                            <span>·</span>
                            <span className="font-mono">{sec.velocityMs.toFixed(2)} m/s</span>
                            <span>·</span>
                            <span>{sec.lengthM}m Length</span>
                            <span>·</span>
                            <span>SMACNA {sec.sheetGaugeGa} Ga</span>
                          </div>
                        </div>
                      </div>

                      {/* Pressure Drop Breakdown */}
                      <div className="flex items-center gap-4 text-right">
                        <div>
                          <div className="text-[11px] text-slate-500">{tr("Straight Loss", "Perda distribuída")}</div>
                          <div className="text-xs font-mono font-semibold text-slate-800">
                            {sec.straightPressureDropPa.toFixed(1)} Pa
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] text-slate-500">{tr("Fittings Loss", "Perda localizada")}</div>
                          <div className="text-xs font-mono font-semibold text-slate-800">
                            {sec.fittingsPressureDropPa.toFixed(1)} Pa
                          </div>
                        </div>

                        <div className="border-l border-slate-200 pl-4">
                          <div className="text-[11px] text-slate-500">{tr("Section Total", "Total do trecho")}</div>
                          <div className="text-sm font-mono font-bold text-slate-900">
                            {sec.totalPressureDropPa.toFixed(1)} Pa
                          </div>
                        </div>

                        <div className="border-l border-slate-200 pl-4">
                          <div className="text-[11px] text-blue-600 font-semibold">{tr("Cumulative Path", "Perda acumulada")}</div>
                          <div className="text-sm font-mono font-bold text-blue-700">
                            {sec.cumulativePressureDropPa.toFixed(1)} Pa
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-1 border-l border-slate-200 pl-3">
                          <button
                            onClick={() => handleMoveDuct(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            title="Move Up"
                          >
                            ↑
                          </button>
                          <button
                            onClick={() => handleMoveDuct(idx, 'down')}
                            disabled={idx === ductSections.length - 1}
                            className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            title="Move Down"
                          >
                            ↓
                          </button>
                          <button
                            onClick={() => setSelectedSectionId(isSelected ? null : sec.id)}
                            className="px-2 py-1 text-xs text-blue-700 hover:bg-blue-50 rounded"
                          >
                            {isSelected ? 'Close' : '+ Fittings'}
                          </button>
                          <button
                            onClick={() => handleDeleteDuctSection(sec.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            title="Delete Section"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Fittings badges */}
                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400">{tr("Attached Fittings:", "Conexões associadas:")}</span>
                      {sec.fittings.length === 0 ? (
                        <span className="text-xs text-slate-400 italic">{tr("No minor loss fittings", "Sem conexões de perda localizada")}</span>
                      ) : (
                        sec.fittings.map((fit) => (
                          <span
                            key={fit.id}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-800 border border-slate-200"
                          >
                            <span className="font-semibold">{fit.quantity}×</span>
                            <span>{fit.name}</span>
                            <span className="font-mono text-slate-500 font-medium">({fit.pressureDropPa.toFixed(1)} Pa)</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFittingFromDuctSection(sec.id, fit.id)}
                              className="text-slate-400 hover:text-red-600 ml-0.5 p-0.5 cursor-pointer"
                              title="Remove accessory"
                            >
                              ✕
                            </button>
                          </span>
                        ))
                      )}
                    </div>

                    {/* Inline Quick Add Fitting Panel when selected */}
                    {isSelected && (
                      <div className="mt-3 p-3 bg-blue-50/50 border border-blue-200 rounded-md space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-blue-900">
                            Add Accessory to Section #{idx + 1} ({sec.name})
                          </span>
                          <div className="flex items-center gap-1 bg-white p-0.5 rounded border border-slate-200 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setQuickDuctMode('catalog')}
                              className={`px-2 py-0.5 rounded font-medium ${
                                quickDuctMode === 'catalog'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              ASHRAE Co Catalog
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickDuctMode('direct_pa')}
                              className={`px-2 py-0.5 rounded font-medium ${
                                quickDuctMode === 'direct_pa'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              Direct ΔP (Pa)
                            </button>
                          </div>
                        </div>

                        {quickDuctMode === 'catalog' ? (
                          <div className="flex flex-col sm:flex-row items-center gap-2">
                            <select
                              value={quickFittingType}
                              onChange={(e) => setQuickFittingType(e.target.value)}
                              className="w-full sm:flex-1 bg-white border border-slate-300 rounded px-2.5 py-1 text-xs"
                            >
                              {DUCT_FITTINGS_CATALOG.map((f) => (
                                <option key={f.type} value={f.type}>
                                  {f.name} (ASHRAE Co = {f.defaultCo.toFixed(2)})
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                              <span className="text-xs text-slate-600">{tr("Qty:", "Qtd.:")}</span>
                              <input
                                type="number"
                                min="1"
                                max="20"
                                value={quickFittingQty}
                                onChange={(e) => setQuickFittingQty(parseInt(e.target.value) || 1)}
                                className="w-16 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono text-center"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddFittingToDuctSection(sec.id)}
                                className="px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded cursor-pointer whitespace-nowrap"
                              >
                                + Add Fitting
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row items-center gap-2">
                            <input
                              type="text"
                              value={quickCustomName}
                              onChange={(e) => setQuickCustomName(e.target.value)}
                              placeholder="Accessory Name"
                              className="w-full sm:flex-1 bg-white border border-slate-300 rounded px-2.5 py-1 text-xs"
                            />
                            <div className="flex items-center gap-1.5 w-full sm:w-auto">
                              <div className="relative">
                                <input
                                  type="number"
                                  min="1"
                                  value={quickCustomPa}
                                  onChange={(e) => setQuickCustomPa(parseFloat(e.target.value) || 0)}
                                  className="w-20 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono pr-6"
                                />
                                <span className="absolute right-1.5 top-1 text-[10px] text-slate-400">Pa</span>
                              </div>
                              <span className="text-xs text-slate-600">{tr("Qty:", "Qtd.:")}</span>
                              <input
                                type="number"
                                min="1"
                                max="20"
                                value={quickFittingQty}
                                onChange={(e) => setQuickFittingQty(parseInt(e.target.value) || 1)}
                                className="w-14 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono text-center"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddFittingToDuctSection(sec.id)}
                                className="px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded cursor-pointer whitespace-nowrap"
                              >
                                + Add Direct Pa
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {pipeSections.length === 0 ? (
              <div className="p-8 text-center bg-white border border-slate-200 rounded-lg">
                <p className="text-sm text-slate-600">{tr("No hydronic pipe sections in current loop.", "Nenhum trecho de tubulação no circuito atual.")}</p>
                <button
                  onClick={handleLoadHospitalPipePreset}
                  className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-md"
                >
                  {tr("Load Hospital Chilled Water Preset", "Carregar exemplo de água gelada hospitalar")}
                </button>
              </div>
            ) : (
              pipeSections.map((sec, idx) => {
                const isSelected = selectedSectionId === sec.id;
                return (
                  <div
                    key={sec.id}
                    className={`bg-white border rounded-lg p-4 transition-all ${
                      isSelected ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {/* Section Identification */}
                      <div className="flex items-start gap-3">
                        <div className="w-7 h-7 rounded bg-blue-900 text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{sec.name}</h3>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-0.5">
                            <span className="font-mono font-medium text-slate-700">{sec.nominalSize}</span>
                            <span>·</span>
                            <span>{sec.flowRateM3h.toFixed(1)} m³/h</span>
                            <span>·</span>
                            <span className="font-mono">{sec.velocityMs.toFixed(2)} m/s</span>
                            <span>·</span>
                            <span>{sec.lengthM}m Length</span>
                            <span>·</span>
                            <span>{sec.waterTempC}°C Water</span>
                          </div>
                        </div>
                      </div>

                      {/* Head Loss Breakdown */}
                      <div className="flex items-center gap-4 text-right">
                        <div>
                          <div className="text-[11px] text-slate-500">{tr("Pipe Head", "Perda na tubulação")}</div>
                          <div className="text-xs font-mono font-semibold text-slate-800">
                            {sec.straightHeadLossM.toFixed(2)} m
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] text-slate-500">{tr("Valves Head", "Perda nas válvulas")}</div>
                          <div className="text-xs font-mono font-semibold text-slate-800">
                            {sec.fittingsHeadLossM.toFixed(2)} m
                          </div>
                        </div>

                        <div className="border-l border-slate-200 pl-4">
                          <div className="text-[11px] text-slate-500">{tr("Section Total", "Total do trecho")}</div>
                          <div className="text-sm font-mono font-bold text-slate-900">
                            {sec.totalHeadLossM.toFixed(2)} m
                          </div>
                        </div>

                        <div className="border-l border-slate-200 pl-4">
                          <div className="text-[11px] text-blue-600 font-semibold">{tr("Cumulative Head", "Perda acumulada")}</div>
                          <div className="text-sm font-mono font-bold text-blue-700">
                            {sec.cumulativeHeadLossM.toFixed(2)} m hd
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-1 border-l border-slate-200 pl-3">
                          <button
                            onClick={() => handleMovePipe(idx, 'up')}
                            disabled={idx === 0}
                            className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            title="Move Up"
                          >
                            ↑
                          </button>
                          <button
                            onClick={() => handleMovePipe(idx, 'down')}
                            disabled={idx === pipeSections.length - 1}
                            className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            title="Move Down"
                          >
                            ↓
                          </button>
                          <button
                            onClick={() => setSelectedSectionId(isSelected ? null : sec.id)}
                            className="px-2 py-1 text-xs text-blue-700 hover:bg-blue-50 rounded"
                          >
                            {isSelected ? 'Close' : '+ Valves'}
                          </button>
                          <button
                            onClick={() => handleDeletePipeSection(sec.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            title="Delete Section"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Fittings badges */}
                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400">{tr("Attached Valves & Fittings:", "Válvulas e conexões associadas:")}</span>
                      {sec.fittings.length === 0 ? (
                        <span className="text-xs text-slate-400 italic">{tr("No minor loss valves", "Sem válvulas de perda localizada")}</span>
                      ) : (
                        sec.fittings.map((fit) => (
                          <span
                            key={fit.id}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-800 border border-slate-200"
                          >
                            <span className="font-semibold">{fit.quantity}×</span>
                            <span>{fit.name}</span>
                            {fit.lossMethod === 'direct_loss' ? (
                              <span className="font-mono text-emerald-700 font-semibold text-[11px]">
                                ({fit.directLossValue} {fit.inputLossUnit || 'kPa'} · {fit.headLossM.toFixed(2)}m hd)
                              </span>
                            ) : (
                              <span className="font-mono text-slate-500 font-medium">
                                (K={fit.calculatedK.toFixed(2)} · {fit.headLossM.toFixed(2)}m hd)
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveFittingFromPipeSection(sec.id, fit.id)}
                              className="text-slate-400 hover:text-red-600 ml-0.5 p-0.5 cursor-pointer"
                              title="Remove valve/fitting"
                            >
                              ✕
                            </button>
                          </span>
                        ))
                      )}
                    </div>

                    {/* Inline Quick Add Valve Panel */}
                    {isSelected && (
                      <div className="mt-3 p-3 bg-blue-50/50 border border-blue-200 rounded-md space-y-2.5 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className="font-semibold text-blue-900">
                            Add Valve / Loss Component to Section #{idx + 1} ({sec.name})
                          </span>
                          <div className="flex items-center gap-1 bg-white p-0.5 rounded border border-slate-200 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setQuickPipeMode('catalog')}
                              className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                                quickPipeMode === 'catalog'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              Catalog K-Factor
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickPipeMode('custom_k')}
                              className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                                quickPipeMode === 'custom_k'
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              Custom K
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuickPipeMode('direct_loss')}
                              className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                                quickPipeMode === 'direct_loss'
                                  ? 'bg-emerald-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              Direct Loss (Pa / kPa)
                            </button>
                          </div>
                        </div>

                        {quickPipeMode === 'catalog' && (
                          <div className="flex flex-col sm:flex-row items-center gap-2">
                            <select
                              value={quickPipeFittingType}
                              onChange={(e) => setQuickPipeFittingType(e.target.value)}
                              className="w-full sm:flex-1 bg-white border border-slate-300 rounded px-2.5 py-1 text-xs"
                            >
                              {PIPE_FITTINGS_CATALOG.filter((f) => f.type !== 'custom_user_fitting').map((f) => (
                                <option key={f.type} value={f.type}>
                                  [{f.category.toUpperCase()}] {f.name} (K = {f.defaultK})
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                              <span className="text-xs text-slate-600">{tr("Qty:", "Qtd.:")}</span>
                              <input
                                type="number"
                                min="1"
                                max="20"
                                value={quickFittingQty}
                                onChange={(e) => setQuickFittingQty(parseInt(e.target.value) || 1)}
                                className="w-16 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono text-center"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddFittingToPipeSection(sec.id)}
                                className="px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded cursor-pointer whitespace-nowrap"
                              >
                                + Add Valve
                              </button>
                            </div>
                          </div>
                        )}

                        {quickPipeMode === 'custom_k' && (
                          <div className="flex flex-col sm:flex-row items-center gap-2">
                            <input
                              type="text"
                              value={quickPipeCustomName}
                              onChange={(e) => setQuickPipeCustomName(e.target.value)}
                              placeholder="Component Name (e.g. Plate Heat Exchanger)"
                              className="w-full sm:flex-1 bg-white border border-slate-300 rounded px-2.5 py-1 text-xs"
                            />
                            <div className="flex items-center gap-1.5 w-full sm:w-auto">
                              <span className="text-xs text-slate-600">K:</span>
                              <input
                                type="number"
                                step="0.1"
                                min="0.01"
                                max="100"
                                value={quickPipeCustomK}
                                onChange={(e) => setQuickPipeCustomK(parseFloat(e.target.value) || 1.0)}
                                className="w-16 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono"
                              />
                              <span className="text-xs text-slate-600">{tr("Qty:", "Qtd.:")}</span>
                              <input
                                type="number"
                                min="1"
                                max="20"
                                value={quickFittingQty}
                                onChange={(e) => setQuickFittingQty(parseInt(e.target.value) || 1)}
                                className="w-14 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono text-center"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddFittingToPipeSection(sec.id)}
                                className="px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded cursor-pointer whitespace-nowrap"
                              >
                                + Add with K
                              </button>
                            </div>
                          </div>
                        )}

                        {quickPipeMode === 'direct_loss' && (
                          <div className="space-y-1.5">
                            <div className="flex flex-col sm:flex-row items-center gap-2">
                              <input
                                type="text"
                                value={quickPipeCustomName}
                                onChange={(e) => setQuickPipeCustomName(e.target.value)}
                                placeholder="Component Name (e.g. Chilled Water Coil, Meter)"
                                className="w-full sm:flex-1 bg-white border border-slate-300 rounded px-2.5 py-1 text-xs"
                              />
                              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                                <input
                                  type="number"
                                  step={quickPipeDirectUnit === 'kPa' ? '0.1' : '10'}
                                  min="0.1"
                                  value={quickPipeDirectLoss}
                                  onChange={(e) => setQuickPipeDirectLoss(parseFloat(e.target.value) || 0)}
                                  className="w-20 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono"
                                />
                                <div className="flex rounded border border-slate-300 overflow-hidden text-xs shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (quickPipeDirectUnit !== 'kPa') {
                                        setQuickPipeDirectUnit('kPa');
                                        setQuickPipeDirectLoss(Number((quickPipeDirectLoss / 1000).toFixed(2)) || 15);
                                      }
                                    }}
                                    className={`px-1.5 py-0.5 font-semibold ${
                                      quickPipeDirectUnit === 'kPa'
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                  >
                                    kPa
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (quickPipeDirectUnit !== 'Pa') {
                                        setQuickPipeDirectUnit('Pa');
                                        setQuickPipeDirectLoss(Math.round(quickPipeDirectLoss * 1000) || 5000);
                                      }
                                    }}
                                    className={`px-1.5 py-0.5 font-semibold ${
                                      quickPipeDirectUnit === 'Pa'
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                  >
                                    Pa
                                  </button>
                                </div>
                                <span className="text-xs text-slate-600">{tr("Qty:", "Qtd.:")}</span>
                                <input
                                  type="number"
                                  min="1"
                                  max="20"
                                  value={quickFittingQty}
                                  onChange={(e) => setQuickFittingQty(parseInt(e.target.value) || 1)}
                                  className="w-14 bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono text-center"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddFittingToPipeSection(sec.id)}
                                  className="px-3 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded cursor-pointer whitespace-nowrap"
                                >
                                  + Add Direct Loss
                                </button>
                              </div>
                            </div>
                            <div className="text-[11px] text-emerald-800 font-mono">
                              Unit Loss: {quickPipeDirectLoss} {quickPipeDirectUnit} ={' '}
                              {(
                                (quickPipeDirectUnit === 'kPa' ? quickPipeDirectLoss * 1000 : quickPipeDirectLoss) /
                                (998 * G_ACCELERATION)
                              ).toFixed(2)}{' '}
                              m water head (Equiv K ≈{' '}
                              {sec.velocityHeadM > 0
                                ? (
                                    (quickPipeDirectUnit === 'kPa' ? quickPipeDirectLoss * 1000 : quickPipeDirectLoss) /
                                    (998 * G_ACCELERATION) /
                                    sec.velocityHeadM
                                  ).toFixed(2)
                                : '1.0'}
                              )
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
