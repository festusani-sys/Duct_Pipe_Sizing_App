/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { UnitSystem, InstallationType, PipeMaterialType, PipeFittingEntry } from '../types/hvac';
import { calculateDarcyWeisbachPipe, getWaterProperties, Units } from '../utils/fluidMechanics';
import {
  PIPE_DIMENSIONS,
  PIPE_ROUGHNESS,
  PIPE_FITTINGS_CATALOG,
  DESIGN_VELOCITY_GUIDELINES,
} from '../utils/fittingCatalog';

interface PipeSizerTabProps {
  language?: 'en' | 'pt-BR';
  unitSystem: UnitSystem;
  installationType: InstallationType;
  onAddPipeSectionToNetwork?: (section: any) => void;
}

export const PipeSizerTab: React.FC<PipeSizerTabProps> = ({ language = 'en',
  unitSystem,
  installationType,
  onAddPipeSectionToNetwork,
}) => {
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  const technicalLabels: Record<string, string> = {
  "Carbon Steel (Sch 40, Commercial)": "Aço carbono (Sch 40, comercial)",
  "Carbon Steel (Sch 80, Heavy Duty)": "Aço carbono (Sch 80, parede reforçada)",
  "Copper (Type L, Standard Plumbing)": "Cobre (tipo L, instalações hidráulicas)",
  "Copper (Type K, Heavy Wall)": "Cobre (tipo K, parede espessa)",
  "Stainless Steel 304": "Aço inoxidável 304",
  "PVC (Sch 40 - Chilled Water Only <=60°C)": "PVC (Sch 40 — somente água gelada, até 60°C)",
  "PPR-PN20 (Polypropylene Random)": "PPR-PN20 (polipropileno copolímero randômico)",
  "PEX (Cross-linked Polyethylene)": "PEX (polietileno reticulado)",
  "Galvanized Steel Sheet (Standard SMACNA)": "Chapa de aço galvanizado (padrão SMACNA)",
  "Spiral Wound Galvanized Steel": "Duto helicoidal de aço galvanizado",
  "Aluminum Smooth Sheet": "Chapa lisa de alumínio",
  "Flexible Duct (Corrugated / Spiral Wire)": "Duto flexível (corrugado / arame helicoidal)",
  "Rigid Fiberglass Duct Board": "Painel rígido de fibra de vidro para dutos",
  "90° Smooth Radius Elbow (r/D = 1.5)": "Curva circular de 90° com raio suave (r/D = 1,5)",
  "90° Smooth Radius Elbow (r/D = 1.0)": "Curva circular de 90° com raio suave (r/D = 1,0)",
  "45° Smooth Elbow": "Curva suave de 45°",
  "Rectangular 90° Elbow w/ Turning Vanes": "Curva retangular de 90° com aletas direcionadoras",
  "Rectangular 90° Radius Bend (r/W = 1.5)": "Curva retangular de 90° com raio (r/W = 1,5)",
  "Rectangular 90° Mitered (NO Vanes)": "Curva retangular de 90° em esquadria (sem aletas)",
  "Rectangular 45° Elbow": "Curva retangular de 45°",
  "90° Tee Junction (Branch Flow)": "Tê de 90° (fluxo na derivação)",
  "90° Tee Junction (Through Run)": "Tê de 90° (fluxo no trecho reto)",
  "45° Wye Branch (Diverging)": "Derivação em Y de 45° (fluxo divergente)",
  "45° Wye (Straight Run)": "Derivação em Y de 45° (trecho reto)",
  "VCD - Opposed Blade Volume Control Damper": "VCD — registro de regulagem com lâminas opostas",
  "VCD - Parallel Blade Volume Control Damper": "VCD — registro de regulagem com lâminas paralelas",
  "Backdraft / Non-Return Shutter Damper": "Registro antirretorno",
  "Constant Air Volume (CAV) Regulator": "Regulador de vazão de ar constante (CAV)",
  "Variable Air Volume (VAV) Terminal Box": "Caixa terminal de vazão de ar variável (VAV)",
  "Fire Damper - Curtain Type A (Blades in Airstream)": "Registro corta-fogo tipo cortina A (lâminas no fluxo)",
  "Fire Damper - Curtain Type B (Blades Out of Airstream)": "Registro corta-fogo tipo cortina B (lâminas fora do fluxo)",
  "Fire / Smoke Damper - Aerofoil Dynamic Multi-blade": "Registro corta-fogo e fumaça dinâmico de múltiplas lâminas aerodinâmicas",
  "Round Dynamic Fire Damper": "Registro corta-fogo circular dinâmico",
  "Fresh Air Intake Weather Louvre (w/ Bird Mesh)": "Veneziana de tomada de ar exterior com tela antipássaros",
  "Exhaust Discharge Weather Louvre (w/ Insect Screen)": "Veneziana de descarga de exaustão com tela anti-insetos",
  "Sand Trap Louvre (Self-Emptying)": "Veneziana separadora de areia (autolimpante)",
  "Pre-Filter Panel (G4 / MERV 8)": "Pré-filtro plano (G4 / MERV 8)",
  "Secondary Bag / Pocket Filter (F7 / MERV 13)": "Filtro secundário de bolsas (F7 / MERV 13)",
  "Absolute HEPA Filter Cell (H14 - 99.995%)": "Filtro absoluto HEPA (H14 — 99,995%)",
  "Rectangular Baffle Silencer (L = 900mm)": "Atenuador acústico retangular de septos (L = 900 mm)",
  "High-Performance Silencer (L = 1500mm)": "Atenuador acústico de alto desempenho (L = 1500 mm)",
  "Circular Pod Silencer (w/ Core Acoustic Bullet)": "Atenuador acústico circular com núcleo central",
  "4-Way Square Ceiling Supply Diffuser": "Difusor quadrado de teto de insuflamento de 4 vias",
  "Swirl Ceiling Diffuser (High Induction)": "Difusor de teto rotacional (alta indução)",
  "Linear Slot Diffuser (2 to 4 Slots)": "Difusor linear de fendas (2 a 4 fendas)",
  "High-Throw Jet Nozzle Diffuser": "Difusor tipo bocal de longo alcance",
  "Perforated Ceiling Return / Exhaust Grille": "Grelha perfurada de teto para retorno / exaustão",
  "Eggcrate Return / Exhaust Grille (90% Free Area)": "Grelha colmeia de retorno / exaustão (90% de área livre)",
  "Chilled Water In-Duct Cooling Coil (4-Row)": "Serpentina de resfriamento a água gelada em duto (4 fileiras)",
  "Hot Water In-Duct Reheat Coil (2-Row)": "Serpentina de reaquecimento a água quente em duto (2 fileiras)",
  "Electric In-Duct Duct Heater (Finned Element)": "Aquecedor elétrico de duto (resistência aletada)",
  "Flexible Air Duct Run (Insulated)": "Trecho de duto flexível isolado",
  "Flexible Duct 90° Bend": "Curva de 90° em duto flexível",
  "Gradual Expansion / Diffuser Transition": "Transição de expansão gradual",
  "Gradual Contraction / Reducer": "Transição de redução gradual",
  "Generic Air Terminal Grille": "Grelha terminal de ar genérica",
  "Generic Sound Attenuator Splitter": "Atenuador acústico genérico de septos",
  "Gate Valve (Fully Open)": "Válvula gaveta (totalmente aberta)",
  "Gate Valve (50% Throttled)": "Válvula gaveta (50% de abertura)",
  "Globe Valve (Straight Pattern, Fully Open)": "Válvula globo reta (totalmente aberta)",
  "Ball Valve (Full Port / Full Bore)": "Válvula esfera de passagem plena",
  "Ball Valve (Standard / Reduced Port)": "Válvula esfera de passagem reduzida",
  "Butterfly Valve (Lug / Wafer Type)": "Válvula borboleta (tipo lug / wafer)",
  "Swing Check Valve": "Válvula de retenção portinhola",
  "Lift Check Valve / Silent Check": "Válvula de retenção de levantamento / silenciosa",
  "Calibrated Manual Balancing Valve (Circuit Setter)": "Válvula de balanceamento manual calibrada",
  "Y-Strainer (Clean 20-Mesh Basket)": "Filtro Y (tela limpa de 20 mesh)",
  "Y-Strainer (50% Clogged / Dirty)": "Filtro Y (50% obstruído)",
  "90° Standard Elbow (Short Radius)": "Curva de 90° padrão (raio curto)",
  "90° Long Radius Elbow (r/D = 1.5)": "Curva de 90° de raio longo (r/D = 1,5)",
  "45° Standard Elbow": "Curva de 45° padrão",
  "Tee Fitting (Through Run)": "Tê (fluxo no trecho reto)",
  "Tee Fitting (Branch Flow 90°)": "Tê (fluxo na derivação de 90°)",
  "Concentric Reducer (Gradual Taper)": "Redução concêntrica gradual",
  "Sudden Contraction / Bushing": "Contração abrupta / bucha de redução",
  "Custom Hydronic Component / Accessory": "Componente / acessório hidráulico personalizado",
  "Rectangular Radius Elbow (Experimental)": "Curva retangular com raio (experimental)",
  "Rectangular Radius Elbow — Geometric Calculation (Experimental)": "Curva retangular com raio — cálculo geométrico (experimental)",
  "Equal Friction": "Perda de carga constante",
  "Velocity Method": "Método da velocidade",
  "Manual Dimensions": "Dimensões manuais",
  "Combined Constraints": "Restrições combinadas",
  "Airflow + friction target": "Vazão + perda de carga desejada",
  "Airflow + desired velocity": "Vazão + velocidade desejada",
  "Airflow + duct size": "Vazão + dimensões do duto",
  "Velocity + friction limit": "Velocidade + limite de perda de carga",
  "Calculation Output & ASHRAE Aerodynamics": "Resultados do cálculo e aerodinâmica ASHRAE",
  "Accessory Catalog (Geometric / Co)": "Catálogo de acessórios (geométrico / Co)",
  "User-Inputted Custom Accessory (Direct ΔP in Pa)": "Acessório personalizado (ΔP direto em Pa)",
  "Select Accessory": "Selecionar acessório",
  "Accessory / Equipment Name": "Nome do acessório / equipamento",
  "Actual Pressure Drop (Pa)": "Perda de pressão real (Pa)",
  "Direct Pa Input": "Entrada direta em Pa",
  "Hydronic Piping Sizer & Darcy-Weisbach Engine": "Dimensionamento hidráulico de tubulações — Darcy-Weisbach",
  "Darcy-Weisbach Hydraulic Output": "Resultados hidráulicos Darcy-Weisbach",
  "Catalog Valves (K-Factor)": "Válvulas do catálogo (coeficiente K)",
  "Custom K-Value": "Coeficiente K personalizado",
  "Direct Loss (Pa / kPa)": "Perda direta (Pa / kPa)",
  "Direct Pressure Drop": "Perda de pressão direta",
  "Fixed Duct Height (Vertical Void Limit)": "Altura fixa do duto (limite de espaço vertical)",
  "Fixed Duct Width (Shaft / Wall Limit)": "Largura fixa do duto (limite de shaft / parede)",
  "Rectangular radius elbows use experimental geometric calculation only. Other accessories retain existing methods.": "Curvas retangulares com raio utilizam somente o cálculo geométrico experimental. Os demais acessórios mantêm os métodos existentes."
};
  const technical = (value: string) => language === 'pt-BR' ? technicalLabels[value] ?? value : value;
  // Inputs
  const [flowRateM3h, setFlowRateM3h] = useState<number>(14.5); // ~64 GPM, 4.03 L/s
  const [pipeFlowUnit, setPipeFlowUnit] = useState<'m3h' | 'ls' | 'gpm'>('m3h');
  const [waterTempC, setWaterTempC] = useState<number>(10); // 10°C chilled water
  const [pipeMaterial, setPipeMaterial] = useState<PipeMaterialType>('carbon_steel_sch40');
  const [selectedNominalSize, setSelectedNominalSize] = useState<string>('DN50 (2")');
  const [pipeLengthM, setPipeLengthM] = useState<number>(20.0);

  // Selected pipe fittings & valves
  const [selectedFittings, setSelectedFittings] = useState<PipeFittingEntry[]>([
    {
      id: 'pf-1',
      type: 'butterfly_valve',
      name: 'Butterfly Valve (Lug / Wafer Type)',
      quantity: 2,
      calculatedK: 0.60,
      pressureDropPa: 0,
      headLossM: 0,
    },
    {
      id: 'pf-2',
      type: 'y_strainer_clean',
      name: 'Y-Strainer (Clean 20-Mesh Basket)',
      quantity: 1,
      calculatedK: 1.50,
      pressureDropPa: 0,
      headLossM: 0,
    },
    {
      id: 'pf-3',
      type: 'balancing_valve',
      name: 'Calibrated Manual Balancing Valve (Circuit Setter)',
      quantity: 1,
      calculatedK: 4.00,
      pressureDropPa: 0,
      headLossM: 0,
    },
    {
      id: 'pf-4',
      type: 'elbow_90_long_radius',
      name: '90° Long Radius Elbow (r/D = 1.5)',
      quantity: 4,
      calculatedK: 0.45,
      pressureDropPa: 0,
      headLossM: 0,
    },
  ]);

  // Fitting to add & input modes
  const [fittingInputMode, setFittingInputMode] = useState<'catalog' | 'custom_k' | 'direct_loss'>('catalog');
  const [fittingToAddType, setFittingToAddType] = useState<string>('gate_valve_open');
  const [fittingQty, setFittingQty] = useState<number>(1);
  const [customFittingName, setCustomFittingName] = useState<string>('Plate Heat Exchanger');
  const [customKValue, setCustomKValue] = useState<number>(3.50);
  const [directFittingName, setDirectFittingName] = useState<string>('Cooling Coil (Chilled Water)');
  const [directLossValue, setDirectLossValue] = useState<number>(15.0);
  const [directLossUnit, setDirectLossUnit] = useState<'kPa' | 'Pa'>('kPa');
  const [showAddedBanner, setShowAddedBanner] = useState(false);

  // Current material & dimension table
  const materialInfo = PIPE_ROUGHNESS[pipeMaterial];
  const availableDimensions = PIPE_DIMENSIONS[pipeMaterial] || PIPE_DIMENSIONS.carbon_steel_sch40;

  // Selected pipe geometry
  const pipeDim = useMemo(() => {
    return availableDimensions.find((d) => d.nominalSize === selectedNominalSize) || availableDimensions[0];
  }, [availableDimensions, selectedNominalSize]);

  // Thermodynamic water properties at current temperature (0°C to 100°C)
  const waterProps = useMemo(() => getWaterProperties(waterTempC), [waterTempC]);

  // Hydraulic Darcy-Weisbach Calculation
  const hydResult = useMemo(() => {
    const pipeCalc = calculateDarcyWeisbachPipe(
      flowRateM3h,
      pipeDim.innerDiameterMm,
      pipeLengthM,
      materialInfo.roughnessMm,
      waterTempC
    );

    let minorHeadLossM = 0;
    let minorPressureDropPa = 0;
    const evaluatedFittings = selectedFittings.map((fit) => {
      let hMinor = 0;
      let dpMinor = 0;
      let calcK = fit.calculatedK;

      if (fit.lossMethod === 'direct_loss' && fit.directLossValue !== undefined && fit.directLossValue > 0) {
        // Direct loss entered in Pa or kPa:
        const unitPa = fit.inputLossUnit === 'kPa' ? fit.directLossValue * 1000 : fit.directLossValue;
        dpMinor = unitPa * fit.quantity;
        hMinor = dpMinor / (waterProps.density * 9.80665);
        calcK = pipeCalc.velocityHeadM > 0 ? (hMinor / fit.quantity) / pipeCalc.velocityHeadM : fit.calculatedK;
      } else {
        // K-factor minor loss calculation:
        const k = fit.customK ?? fit.calculatedK;
        hMinor = k * pipeCalc.velocityHeadM * fit.quantity;
        dpMinor = hMinor * waterProps.density * 9.80665;
        calcK = k;
      }

      minorHeadLossM += hMinor;
      minorPressureDropPa += dpMinor;
      return {
        ...fit,
        calculatedK: calcK,
        headLossM: hMinor,
        pressureDropPa: dpMinor,
      };
    });

    const totalHeadLossM = pipeCalc.headLossM + minorHeadLossM;
    const totalPressureDropPa = pipeCalc.pressureDropPa + minorPressureDropPa;

    // Weight and insulation calculations
    const innerRadiusM = pipeDim.innerDiameterMm / 2000;
    const outerRadiusM = pipeDim.outerDiameterMm / 2000;
    const waterVolumeM3 = Math.PI * innerRadiusM * innerRadiusM * pipeLengthM;
    const waterWeightKg = waterVolumeM3 * waterProps.density;
    const emptyWeightKg = pipeDim.weightPerMEmptyKg * pipeLengthM;
    const filledWeightKg = emptyWeightKg + waterWeightKg;
    const insulationAreaM2 = Math.PI * (pipeDim.outerDiameterMm / 1000) * pipeLengthM * 1.1; // with fitting allowance

    return {
      ...pipeCalc,
      fittings: evaluatedFittings,
      minorHeadLossM,
      minorPressureDropPa,
      totalHeadLossM,
      totalPressureDropPa,
      waterVolumeM3,
      emptyWeightKg,
      filledWeightKg,
      insulationAreaM2,
    };
  }, [flowRateM3h, pipeDim, pipeLengthM, materialInfo.roughnessMm, waterTempC, selectedFittings, waterProps]);

  // Velocity standards check
  const velocityLimits = DESIGN_VELOCITY_GUIDELINES[installationType];
  const isVelocityExceeded = hydResult.velocityMs > velocityLimits.pipeMainMaxMs;

  // Temperature warning for PVC
  const isTempTooHighForMaterial = waterTempC > materialInfo.maxTempC;

  const handleAddFitting = () => {
    if (fittingInputMode === 'catalog') {
      const def = PIPE_FITTINGS_CATALOG.find((f) => f.type === fittingToAddType);
      if (!def) return;

      const newFit: PipeFittingEntry = {
        id: Math.random().toString(36).substring(2, 9),
        type: def.type,
        name: def.name,
        quantity: fittingQty,
        lossMethod: 'k_factor',
        calculatedK: def.defaultK,
        headLossM: 0,
        pressureDropPa: 0,
      };
      setSelectedFittings([...selectedFittings, newFit]);
    } else if (fittingInputMode === 'custom_k') {
      if (!customFittingName.trim() || customKValue <= 0) return;

      const newFit: PipeFittingEntry = {
        id: Math.random().toString(36).substring(2, 9),
        type: 'custom_user_fitting',
        name: customFittingName.trim(),
        quantity: fittingQty,
        lossMethod: 'k_factor',
        customK: customKValue,
        calculatedK: customKValue,
        headLossM: 0,
        pressureDropPa: 0,
      };
      setSelectedFittings([...selectedFittings, newFit]);
    } else if (fittingInputMode === 'direct_loss') {
      if (!directFittingName.trim() || directLossValue <= 0) return;

      const unitPa = directLossUnit === 'kPa' ? directLossValue * 1000 : directLossValue;
      const equivHeadM = unitPa / (waterProps.density * 9.80665);
      const equivK = hydResult.velocityHeadM > 0 ? equivHeadM / hydResult.velocityHeadM : 1.0;

      const newFit: PipeFittingEntry = {
        id: Math.random().toString(36).substring(2, 9),
        type: 'custom_user_fitting',
        name: directFittingName.trim(),
        quantity: fittingQty,
        lossMethod: 'direct_loss',
        inputLossUnit: directLossUnit,
        directLossValue: directLossValue,
        calculatedK: equivK,
        headLossM: equivHeadM * fittingQty,
        pressureDropPa: unitPa * fittingQty,
      };
      setSelectedFittings([...selectedFittings, newFit]);
    }
  };

  const handleRemoveFitting = (id: string) => {
    setSelectedFittings(selectedFittings.filter((f) => f.id !== id));
  };

  const handleSendToNetwork = () => {
    if (onAddPipeSectionToNetwork) {
      const section = {
        id: `pipe-sec-${Date.now()}`,
        name: `${pipeDim.nominalSize} ${materialInfo.name.split(' ')[0]} Pipe (${flowRateM3h.toFixed(1)} m³/h)`,
        flowRateM3h,
        nominalSize: pipeDim.nominalSize,
        innerDiameterMm: pipeDim.innerDiameterMm,
        outerDiameterMm: pipeDim.outerDiameterMm,
        wallThicknessMm: pipeDim.wallThicknessMm,
        lengthM: pipeLengthM,
        material: pipeMaterial,
        roughnessMm: materialInfo.roughnessMm,
        waterTempC,
        velocityMs: hydResult.velocityMs,
        velocityHeadM: hydResult.velocityHeadM,
        reynoldsNumber: hydResult.reynolds,
        frictionFactor: hydResult.frictionFactor,
        unitHeadLossMM: hydResult.unitHeadLossMM,
        unitPressureDropPaM: hydResult.unitPressureDropPaM,
        straightPressureDropPa: hydResult.pressureDropPa,
        straightHeadLossM: hydResult.headLossM,
        fittings: hydResult.fittings,
        fittingsPressureDropPa: hydResult.minorPressureDropPa,
        fittingsHeadLossM: hydResult.minorHeadLossM,
        totalPressureDropPa: hydResult.totalPressureDropPa,
        totalHeadLossM: hydResult.totalHeadLossM,
        cumulativeHeadLossM: hydResult.totalHeadLossM,
        pipeWeightEmptyKg: hydResult.emptyWeightKg,
        pipeWeightFilledKg: hydResult.filledWeightKg,
        insulationAreaM2: hydResult.insulationAreaM2,
      };
      onAddPipeSectionToNetwork(section);
      setShowAddedBanner(true);
      setTimeout(() => setShowAddedBanner(false), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title & Introduction */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {technical("Hydronic Piping Sizer & Darcy-Weisbach Engine")}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Rigorous friction loss calculations for water up to 100°C using temperature-dependent density and viscosity formulations (Tanaka / Vogel), Colebrook-White friction factor, and valve minor loss coefficients.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleSendToNetwork}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors shadow-xs"
            >
              + Add Section to Network
            </button>
          </div>
        </div>
        {showAddedBanner && (
          <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 rounded flex items-center justify-between">
            <span>{tr("Successfully added pipe section to active Hydronic Network Builder!", "Trecho de tubulação adicionado à rede hidráulica!")}</span>
            <span className="font-semibold cursor-pointer" onClick={() => setShowAddedBanner(false)}>✕</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Water Conditions & Pipe Specs (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Water Temperature & Fluid Properties */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                1. Water Conditions (Up to 100°C)
              </h2>
              <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                {waterTempC}°C ({Math.round(Units.cToF(waterTempC))}°F)
              </span>
            </div>

            {/* Temperature Slider */}
            <div>
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>0°C (Freezing limit)</span>
                <span>50°C</span>
                <span>100°C (Atm. Boiling)</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={waterTempC}
                onChange={(e) => setWaterTempC(parseInt(e.target.value))}
                className="w-full accent-blue-600 cursor-pointer"
              />
              {/* Temperature Presets */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 mt-2 text-center">
                {[
                  { label: 'Chilled', t: 6 },
                  { label: 'Return', t: 12 },
                  { label: 'Heat Pump', t: 45 },
                  { label: 'DHW', t: 60 },
                  { label: 'Heating', t: 80 },
                  { label: 'High Temp', t: 95 },
                ].map((item) => (
                  <button
                    key={technical(item.label)}
                    onClick={() => setWaterTempC(item.t)}
                    className={`py-1 text-[11px] rounded border transition-colors ${
                      waterTempC === item.t
                        ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {technical(item.label)} ({item.t}°C)
                  </button>
                ))}
              </div>
            </div>

            {/* Calculated Thermodynamic Properties */}
            <div className="p-3 bg-slate-50 rounded-md border border-slate-200 grid grid-cols-3 gap-2 text-xs">
              <div>
                <div className="text-[10px] text-slate-500 uppercase">{tr("Density (ρ)", "Densidade (ρ)")}</div>
                <div className="font-mono font-bold text-slate-800">{waterProps.density.toFixed(1)} kg/m³</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase">{tr("Viscosity (μ)", "Viscosidade (μ)")}</div>
                <div className="font-mono font-bold text-slate-800">{(waterProps.dynamicViscosity * 1000).toFixed(3)} mPa·s</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500 uppercase">{tr("Kinematic (ν)", "Viscosidade cinemática (ν)")}</div>
                <div className="font-mono font-bold text-slate-800">{(waterProps.kinematicViscosity * 1e6).toFixed(3)} mm²/s</div>
              </div>
            </div>
          </div>

          {/* Pipe Material & Size Selection */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              2. Pipe Geometry &amp; Flow Rate
            </h2>

            {/* Flow Rate with unit switcher */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5">
                <span>
                  Water Flow Rate (in <span className="font-bold text-blue-700">{pipeFlowUnit === 'ls' ? 'L/s (Liters/sec)' : pipeFlowUnit === 'm3h' ? 'm³/h' : 'GPM'}</span>)
                </span>
                {/* Unit Switcher */}
                <div className="flex items-center bg-slate-100 p-0.5 rounded border border-slate-200 text-xs">
                  <button
                    onClick={() => setPipeFlowUnit('m3h')}
                    className={`px-2 py-0.5 rounded font-medium transition-colors ${
                      pipeFlowUnit === 'm3h' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    m³/h
                  </button>
                  <button
                    onClick={() => setPipeFlowUnit('ls')}
                    className={`px-2 py-0.5 rounded font-medium transition-colors ${
                      pipeFlowUnit === 'ls' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    L/s
                  </button>
                  <button
                    onClick={() => setPipeFlowUnit('gpm')}
                    className={`px-2 py-0.5 rounded font-medium transition-colors ${
                      pipeFlowUnit === 'gpm' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    GPM
                  </button>
                </div>
              </div>
              <input
                type="number"
                min="0.05"
                max="5000"
                step={pipeFlowUnit === 'ls' ? '0.2' : '0.5'}
                value={
                  pipeFlowUnit === 'ls'
                    ? Number((flowRateM3h / 3.6).toFixed(2))
                    : pipeFlowUnit === 'gpm'
                    ? Number(Units.m3hToGpm(flowRateM3h).toFixed(1))
                    : Number(flowRateM3h.toFixed(2))
                }
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0.1;
                  if (pipeFlowUnit === 'ls') {
                    setFlowRateM3h(val * 3.6);
                  } else if (pipeFlowUnit === 'gpm') {
                    setFlowRateM3h(Units.gpmToM3h(val));
                  } else {
                    setFlowRateM3h(val);
                  }
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded px-3 py-2 text-sm font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold"
              />
              <div className="text-[11px] text-slate-500 font-mono mt-1">
                {flowRateM3h.toFixed(1)} m³/h · {(flowRateM3h / 3.6).toFixed(2)} L/s · {Units.m3hToGpm(flowRateM3h).toFixed(1)} GPM
              </div>
            </div>

            {/* Pipe Material */}
            <div>
              <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Pipe Material Specification", "Especificação do material da tubulação")}</label>
              <select
                value={pipeMaterial}
                onChange={(e) => {
                  const mat = e.target.value as PipeMaterialType;
                  setPipeMaterial(mat);
                  // Ensure selected nominal size exists in new material
                  const dims = PIPE_DIMENSIONS[mat] || [];
                  if (!dims.some((d) => d.nominalSize === selectedNominalSize) && dims.length > 0) {
                    setSelectedNominalSize(dims[0].nominalSize);
                  }
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900"
              >
                {Object.entries(PIPE_ROUGHNESS).map(([key, val]) => (
                  <option key={key} value={key}>
                    {technical(val.name)} (ε = {val.roughnessMm} mm)
                  </option>
                ))}
              </select>
              {isTempTooHighForMaterial && (
                <div className="mt-1.5 p-2 bg-red-50 border border-red-200 text-xs text-red-800 rounded">
                  Temperature warning: {technical(materialInfo.name)} has a maximum rated temperature of {materialInfo.maxTempC}°C. Current water temp is {waterTempC}°C.
                </div>
              )}
            </div>

            {/* Nominal Pipe Size */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Nominal Pipe Size", "Diâmetro nominal")}</label>
                <select
                  value={selectedNominalSize}
                  onChange={(e) => setSelectedNominalSize(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-900"
                >
                  {availableDimensions.map((d) => (
                    <option key={d.nominalSize} value={d.nominalSize}>
                      {d.nominalSize} (ID: {d.innerDiameterMm} mm)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Pipe Run Length ({unitSystem === 'SI' ? 'm' : 'ft'})</label>
                <input
                  type="number"
                  min="0.5"
                  max="1000"
                  step="1"
                  value={pipeLengthM}
                  onChange={(e) => setPipeLengthM(parseFloat(e.target.value) || 10)}
                  className="w-full bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            {/* Geometry details */}
            <div className="p-3 bg-slate-50 rounded border border-slate-200 text-xs grid grid-cols-3 gap-2">
              <div>
                <span className="text-slate-500">{tr("Outer Dia:", "Diâmetro externo:")}</span>
                <div className="font-mono font-semibold">{pipeDim.outerDiameterMm} mm</div>
              </div>
              <div>
                <span className="text-slate-500">{tr("Inner Dia:", "Diâmetro interno:")}</span>
                <div className="font-mono font-semibold">{pipeDim.innerDiameterMm} mm</div>
              </div>
              <div>
                <span className="text-slate-500">{tr("Wall Thk:", "Espessura da parede:")}</span>
                <div className="font-mono font-semibold">{pipeDim.wallThicknessMm} mm</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Darcy-Weisbach Hydraulic Output & Valves (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Hydraulic Calculation Output Card */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              {technical("Darcy-Weisbach Hydraulic Output")}
            </h2>

            {/* KPI Banner */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-lg border border-slate-200 mb-4">
              <div>
                <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Water Velocity", "Velocidade da água")}</div>
                <div className={`text-base font-bold font-mono mt-0.5 ${isVelocityExceeded ? 'text-amber-600' : 'text-slate-900'}`}>
                  {hydResult.velocityMs.toFixed(2)} m/s
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {Units.msToFps(hydResult.velocityMs).toFixed(2)} fps
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Head Loss Gradient", "Perda de carga unitária")}</div>
                <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {(hydResult.unitHeadLossMM * 100).toFixed(2)} m/100m
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {(hydResult.unitHeadLossMM * 100).toFixed(2)} ft/100ft
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Fittings Head Loss", "Perda de carga nas conexões")}</div>
                <div className="text-base font-bold font-mono text-slate-900 mt-0.5">
                  {hydResult.minorHeadLossM.toFixed(2)} m
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {(hydResult.minorHeadLossM * 3.28084).toFixed(2)} ft hd
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-500 uppercase tracking-wider">{tr("Total Section Head", "Perda total do trecho")}</div>
                <div className="text-base font-bold font-mono text-black mt-0.5">
                  {hydResult.totalHeadLossM.toFixed(2)} m
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {(hydResult.totalPressureDropPa / 1000).toFixed(1)} kPa
                </div>
              </div>
            </div>

            {/* Velocity Standards Compliance Banner */}
            {isVelocityExceeded ? (
              <div className="p-3 bg-amber-50 border border-amber-200 text-xs text-amber-800 rounded-md mb-4 flex items-start gap-2">
                <span className="font-bold shrink-0">{tr("Velocity Warning:", "Aviso de velocidade:")}</span>
                <span>
                  Water velocity ({hydResult.velocityMs.toFixed(2)} m/s) exceeds the recommended limit for{' '}
                  <span className="font-semibold">{installationType}</span> installations ({velocityLimits.pipeMainMaxMs} m/s). Select a larger nominal pipe size to prevent erosive wear and water hammer noise.
                </span>
              </div>
            ) : (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 rounded-md mb-4 flex items-center justify-between">
                <span>Velocity is within design standard for {installationType} installations (Max {velocityLimits.pipeMainMaxMs} m/s).</span>
                <span className="font-semibold font-mono">{tr("Optimal Hydraulic Range", "Faixa hidráulica ideal")}</span>
              </div>
            )}

            {/* Detailed Hydraulic Mechanics Table */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs border-t border-slate-100 pt-3">
              <div>
                <span className="text-slate-500">{tr("Reynolds Number (Re):", "Número de Reynolds (Re):")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">
                  {Math.round(hydResult.reynolds).toLocaleString()} ({hydResult.reynolds > 4000 ? 'Turbulent' : 'Laminar'})
                </span>
              </div>
              <div>
                <span className="text-slate-500">{tr("Friction Factor (f):", "Fator de atrito (f):")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{hydResult.frictionFactor.toFixed(4)}</span>
              </div>
              <div>
                <span className="text-slate-500">{tr("Velocity Head (v²/2g):", "Altura cinética (v²/2g):")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{hydResult.velocityHeadM.toFixed(3)} m</span>
              </div>
              <div>
                <span className="text-slate-500">{tr("Straight Pipe Head:", "Perda de carga distribuída:")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{hydResult.headLossM.toFixed(2)} m ({Math.round(hydResult.pressureDropPa / 1000)} kPa)</span>
              </div>
              <div>
                <span className="text-slate-500">{tr("Fittings Head:", "Perda de carga localizada:")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{hydResult.minorHeadLossM.toFixed(2)} m</span>
              </div>
              <div>
                <span className="text-slate-500">{tr("Total Pressure Loss:", "Perda de pressão total:")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{(hydResult.totalPressureDropPa / 1000).toFixed(2)} kPa ({Units.paToPsi(hydResult.totalPressureDropPa).toFixed(2)} psi)</span>
              </div>
              <div>
                <span className="text-slate-500">{tr("Empty Pipe Weight:", "Peso da tubulação vazia:")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{hydResult.emptyWeightKg.toFixed(1)} kg</span>
              </div>
              <div>
                <span className="text-slate-500">{tr("Filled Operating Weight:", "Peso operacional:")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{hydResult.filledWeightKg.toFixed(1)} kg</span>
              </div>
              <div>
                <span className="text-slate-500">{tr("Insulation Area:", "Área de isolamento:")}</span>{' '}
                <span className="font-mono font-semibold text-slate-800">{hydResult.insulationAreaM2.toFixed(1)} m²</span>
              </div>
            </div>
          </div>

          {/* Valve & Pipe Fitting Catalog Explorer */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  3. Pipe Valves &amp; Minor Loss Fittings
                </h2>
                <p className="text-xs text-slate-500">
                  Minor resistance losses via Crane TP 410 K-factors or direct user-specified pressure drop (Pa / kPa).
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-xs text-slate-500">{tr("Total Minor Loss:", "Perda localizada total:")}</span>{' '}
                <span className="text-sm font-bold font-mono text-slate-900">
                  {hydResult.minorHeadLossM.toFixed(2)} m hd ({(hydResult.minorPressureDropPa / 1000).toFixed(1)} kPa)
                </span>
              </div>
            </div>

            {/* Input Mode Selector Bar */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setFittingInputMode('catalog')}
                className={`flex-1 py-1.5 px-2.5 rounded-md text-center transition-all cursor-pointer ${
                  fittingInputMode === 'catalog'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {technical("Catalog Valves (K-Factor)")}
              </button>
              <button
                type="button"
                onClick={() => setFittingInputMode('custom_k')}
                className={`flex-1 py-1.5 px-2.5 rounded-md text-center transition-all cursor-pointer ${
                  fittingInputMode === 'custom_k'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {technical("Custom K-Value")}
              </button>
              <button
                type="button"
                onClick={() => setFittingInputMode('direct_loss')}
                className={`flex-1 py-1.5 px-2.5 rounded-md text-center transition-all cursor-pointer ${
                  fittingInputMode === 'direct_loss'
                    ? 'bg-white text-emerald-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {technical("Direct Loss (Pa / kPa)")}
              </button>
            </div>

            {/* Add Valve toolbar */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              {fittingInputMode === 'catalog' && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-8">
                    <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Select Valve / Fitting", "Selecionar válvula / conexão")}</label>
                    <select
                      value={fittingToAddType}
                      onChange={(e) => setFittingToAddType(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      {PIPE_FITTINGS_CATALOG.filter((f) => f.type !== 'custom_user_fitting').map((f) => (
                        <option key={f.type} value={f.type}>
                          [{f.category.toUpperCase()}] {technical(f.name)} (K = {f.defaultK})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Quantity", "Quantidade")}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="50"
                        value={fittingQty}
                        onChange={(e) => setFittingQty(parseInt(e.target.value) || 1)}
                        className="w-16 bg-white border border-slate-300 rounded px-2 py-1.5 text-xs font-mono text-center"
                      />
                      <button
                        type="button"
                        onClick={handleAddFitting}
                        className="flex-1 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded transition-colors whitespace-nowrap cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {fittingInputMode === 'custom_k' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-6">
                      <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Custom Component Name", "Nome do componente personalizado")}</label>
                      <input
                        type="text"
                        value={customFittingName}
                        onChange={(e) => setCustomFittingName(e.target.value)}
                        placeholder="e.g. Modulating Control Valve, Plate HEX"
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Loss Coeff (K)", "Coeficiente de perda (K)")}</label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.01"
                        max="100"
                        value={customKValue}
                        onChange={(e) => setCustomKValue(parseFloat(e.target.value) || 1.0)}
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Quantity", "Quantidade")}</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={fittingQty}
                          onChange={(e) => setFittingQty(parseInt(e.target.value) || 1)}
                          className="w-14 bg-white border border-slate-300 rounded px-2 py-1.5 text-xs font-mono text-center"
                        />
                        <button
                          type="button"
                          onClick={handleAddFitting}
                          className="flex-1 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded transition-colors whitespace-nowrap cursor-pointer"
                        >
                          + Add K
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Computed unit head loss at current velocity ({hydResult.velocityMs.toFixed(2)} m/s):{' '}
                    <span className="font-semibold text-slate-700">
                      {(customKValue * hydResult.velocityHeadM).toFixed(3)} m hd ({((customKValue * hydResult.velocityHeadM * waterProps.density * 9.80665) / 1000).toFixed(2)} kPa)
                    </span>
                  </div>
                </div>
              )}

              {fittingInputMode === 'direct_loss' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-5">
                      <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Component Description", "Descrição do componente")}</label>
                      <input
                        type="text"
                        value={directFittingName}
                        onChange={(e) => setDirectFittingName(e.target.value)}
                        placeholder="e.g. AHU Cooling Coil, Ultrasonic Flow Meter"
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        {technical("Direct Pressure Drop")}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step={directLossUnit === 'kPa' ? '0.1' : '10'}
                          min="0.1"
                          value={directLossValue}
                          onChange={(e) => setDirectLossValue(parseFloat(e.target.value) || 0)}
                          className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs font-mono"
                        />
                        <div className="flex rounded border border-slate-300 overflow-hidden shrink-0 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              if (directLossUnit !== 'kPa') {
                                setDirectLossUnit('kPa');
                                setDirectLossValue(Number((directLossValue / 1000).toFixed(2)) || 15);
                              }
                            }}
                            className={`px-2 py-1 font-semibold ${
                              directLossUnit === 'kPa'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            kPa
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (directLossUnit !== 'Pa') {
                                setDirectLossUnit('Pa');
                                setDirectLossValue(Math.round(directLossValue * 1000) || 5000);
                              }
                            }}
                            className={`px-2 py-1 font-semibold ${
                              directLossUnit === 'Pa'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            Pa
                          </button>
                        </div>
                      </div>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-xs font-medium text-slate-700 block mb-1">{tr("Quantity", "Quantidade")}</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={fittingQty}
                          onChange={(e) => setFittingQty(parseInt(e.target.value) || 1)}
                          className="w-14 bg-white border border-slate-300 rounded px-2 py-1.5 text-xs font-mono text-center"
                        />
                        <button
                          type="button"
                          onClick={handleAddFitting}
                          className="flex-1 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded transition-colors whitespace-nowrap cursor-pointer"
                        >
                          + Add ΔP
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-emerald-800 bg-emerald-50/70 border border-emerald-200/60 p-2 rounded font-mono flex items-center justify-between">
                    <span>
                      Unit Loss: {directLossValue} {directLossUnit} ={' '}
                      {(
                        (directLossUnit === 'kPa' ? directLossValue * 1000 : directLossValue) /
                        (waterProps.density * 9.80665)
                      ).toFixed(2)}{' '}
                      m water head
                    </span>
                    <span className="font-semibold text-slate-700">
                      Derived Equiv K ={' '}
                      {hydResult.velocityHeadM > 0
                        ? (
                            (directLossUnit === 'kPa' ? directLossValue * 1000 : directLossValue) /
                            (waterProps.density * 9.80665) /
                            hydResult.velocityHeadM
                          ).toFixed(2)
                        : 'N/A'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* List of active valves & fittings */}
            <div className="space-y-2">
              {hydResult.fittings.map((fit) => (
                <div
                  key={fit.id}
                  className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs hover:bg-slate-100 transition-colors"
                >
                  <div className="flex-1 pr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">
                        {fit.quantity}× {technical(fit.name)}
                      </span>
                      {fit.lossMethod === 'direct_loss' ? (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Direct ΔP: {fit.directLossValue} {fit.inputLossUnit || 'kPa'}
                        </span>
                      ) : fit.customK ? (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                          Custom K = {fit.customK.toFixed(2)}
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Minor Loss K = {fit.calculatedK.toFixed(2)} · Nominal Size: {pipeDim.nominalSize}
                      {fit.lossMethod === 'direct_loss' && ` · Manufacturer Direct Pressure Loss`}
                    </div>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    <div>
                      <div className="font-mono font-bold text-slate-900">{fit.headLossM.toFixed(3)} m hd</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {(fit.pressureDropPa / 1000).toFixed(2)} kPa
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveFitting(fit.id)}
                      className="text-slate-400 hover:text-red-600 transition-colors px-1 cursor-pointer"
                      title="Remove valve"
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
