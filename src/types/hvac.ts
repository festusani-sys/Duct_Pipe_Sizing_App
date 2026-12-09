/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UnitSystem = 'SI' | 'IP'; // SI: m3/h, L/s, mm, Pa, m, C | IP: CFM, GPM, in, in.wg, ft, F
export type InstallationType = 'residential' | 'commercial' | 'industrial';
export type DuctShape = 'round' | 'rectangular';
export type SystemMedium = 'air' | 'water';

export interface AirProperties {
  temperatureC: number; // default 20°C
  pressureAtm: number; // standard 1.0 atm (101.325 kPa)
  density: number; // kg/m3 (approx 1.204 at 20°C)
  dynamicViscosity: number; // Pa.s (approx 1.82e-5)
  kinematicViscosity: number; // m2/s (approx 1.516e-5)
}

export interface WaterProperties {
  temperatureC: number; // 0°C to 100°C
  density: number; // kg/m3 (calculated via Tanaka formulation)
  dynamicViscosity: number; // Pa.s (calculated via Vogel equation)
  kinematicViscosity: number; // m2/s
}

export type DuctMaterialType = 'galvanized_steel' | 'spiral_steel' | 'aluminum' | 'flexible_aluminum' | 'fiberglass_board';
export type PipeMaterialType = 'carbon_steel_sch40' | 'carbon_steel_sch80' | 'copper_type_l' | 'copper_type_k' | 'stainless_304' | 'pvc_sch40' | 'ppr_pn20' | 'pex';

export interface MaterialRoughness {
  name: string;
  roughnessMm: number; // absolute roughness epsilon in mm
  category: 'duct' | 'pipe';
}

export type DuctFittingType =
  | 'elbow_90_smooth_r15'
  | 'elbow_90_smooth_r10'
  | 'elbow_45_smooth'
  | 'rect_elbow_90_vanes'
  | 'rect_elbow_90_mitered'
  | 'rect_elbow_90_radius'
  | 'rect_elbow_45'
  | 'tee_90_branch'
  | 'tee_90_straight'
  | 'wye_45_branch'
  | 'wye_45_straight'
  | 'flex_duct_run'
  | 'flex_bend_90'
  | 'vcd_opposed_blade'
  | 'vcd_parallel_blade'
  | 'backdraft_damper'
  | 'cav_constant_air_regulator'
  | 'vav_terminal_box'
  | 'fire_damper_curtain_a'
  | 'fire_damper_curtain_b'
  | 'fire_damper_multiblade'
  | 'fire_damper_round'
  | 'transition_expansion'
  | 'transition_contraction'
  | 'weather_louvre_intake'
  | 'weather_louvre_exhaust'
  | 'sand_trap_louvre'
  | 'filter_pre_g4'
  | 'filter_bag_f7'
  | 'filter_hepa_h14'
  | 'silencer_baffle_900'
  | 'silencer_high_perf_1500'
  | 'silencer_circular_pod'
  | 'diffuser_4way_ceiling'
  | 'diffuser_swirl'
  | 'diffuser_linear_slot'
  | 'diffuser_jet_nozzle'
  | 'grille_return_perforated'
  | 'grille_return_eggcrate'
  | 'coil_cooling_chilled_water'
  | 'coil_heating_hot_water'
  | 'heater_electric_duct'
  | 'grille_diffuser'
  | 'sound_attenuator'
  | 'custom_user_accessory';

export interface DuctFittingEntry {
  id: string;
  type: DuctFittingType;
  name: string;
  quantity: number;
  category?: 'elbow' | 'branch' | 'transition' | 'damper' | 'louvre' | 'filter' | 'silencer' | 'terminal' | 'coil' | 'flex' | 'custom';
  lossMethod?: 'ashrae_coefficient' | 'direct_pressure_drop'; // ASHRAE Co vs user inputted actual Pa drop
  directPressureDropPa?: number; // User inputted actual pressure drop in Pa per unit
  // Specific modifiers:
  damperAngleDeg?: number; // 0, 15, 30, 45
  flexLengthM?: number; // for flex duct runs
  flexCompressionPct?: number; // 0, 4, 15, 30%
  customCo?: number;
  calculatedLossCo: number; // C_o (specified or derived as directPa / Pv)
  fixedPressureDropPa?: number; // for backward compatibility
  pressureDropPa: number; // Total pressure drop in Pa (qty * unit drop)
}

export type PipeFittingType =
  | 'gate_valve_open'
  | 'gate_valve_half'
  | 'globe_valve_open'
  | 'ball_valve_full'
  | 'ball_valve_reduced'
  | 'butterfly_valve'
  | 'swing_check_valve'
  | 'lift_check_valve'
  | 'balancing_valve'
  | 'y_strainer_clean'
  | 'y_strainer_fouled'
  | 'elbow_90_standard'
  | 'elbow_90_long_radius'
  | 'elbow_45'
  | 'tee_straight'
  | 'tee_branch'
  | 'reducer_gradual'
  | 'reducer_sudden'
  | 'custom_user_fitting';

export type PipeFittingLossMethod = 'k_factor' | 'direct_loss';

export interface PipeFittingEntry {
  id: string;
  type: PipeFittingType;
  name: string;
  quantity: number;
  lossMethod?: PipeFittingLossMethod; // 'k_factor' vs 'direct_loss' in Pa or kPa
  inputLossUnit?: 'Pa' | 'kPa'; // When user enters direct pressure loss
  directLossValue?: number; // User inputted value in Pa or kPa
  customK?: number;
  calculatedK: number; // Minor loss coefficient K (or derived from direct head loss)
  pressureDropPa: number; // Total pressure drop in Pa (qty * unit drop)
  headLossM: number; // Total head loss in m (qty * unit head loss)
}

export interface DuctSection {
  id: string;
  name: string;
  airflowM3h: number; // internal canonical unit: m3/h
  shape: DuctShape;
  // For round:
  diameterMm: number;
  // For rectangular:
  widthMm: number;
  heightMm: number;
  equivalentDiameterMm: number;
  hydraulicDiameterMm: number;
  aspectRatio: number;
  lengthM: number;
  material: DuctMaterialType;
  roughnessMm: number;
  // Calculated:
  velocityMs: number;
  velocityPressurePa: number;
  reynoldsNumber: number;
  frictionFactor: number;
  unitFrictionRatePaM: number; // Pa/m
  straightPressureDropPa: number;
  fittings: DuctFittingEntry[];
  fittingsPressureDropPa: number;
  totalPressureDropPa: number;
  cumulativePressureDropPa: number;
  // SMACNA / BOQ:
  sheetGaugeGa: number;
  sheetThicknessMm: number;
  surfaceAreaM2: number;
  sheetWeightKg: number;
  insulationAreaM2: number;
}

export interface PipeSection {
  id: string;
  name: string;
  flowRateM3h: number; // canonical unit: m3/h
  nominalSize: string; // e.g. "DN50 (2\")"
  innerDiameterMm: number;
  outerDiameterMm: number;
  wallThicknessMm: number;
  lengthM: number;
  material: PipeMaterialType;
  roughnessMm: number;
  // Water condition:
  waterTempC: number;
  // Calculated:
  velocityMs: number;
  velocityHeadM: number;
  reynoldsNumber: number;
  frictionFactor: number;
  unitHeadLossMM: number; // m/m
  unitPressureDropPaM: number; // Pa/m
  straightPressureDropPa: number;
  straightHeadLossM: number;
  fittings: PipeFittingEntry[];
  fittingsPressureDropPa: number;
  fittingsHeadLossM: number;
  totalPressureDropPa: number;
  totalHeadLossM: number;
  cumulativeHeadLossM: number;
  // BOQ info:
  pipeWeightEmptyKg: number;
  pipeWeightFilledKg: number;
  insulationAreaM2: number;
}

export interface ApprovalSignatory {
  name: string;
  title: string;
  date: string;
  status: string; // e.g. "Signed", "Checked & Verified", "Approved for Construction"
  notes?: string;
}

export interface ReportApprovalBlock {
  preparedBy: ApprovalSignatory;
  checkedBy: ApprovalSignatory;
  approvedBy: ApprovalSignatory;
}

export interface ReportOutputOptions {
  reportTitle: string; // Defaults to "EndyFlowCalc Design Report"
  includeCoverHeader: boolean;
  includeMetadata: boolean;
  includeKpiSummary: boolean;
  includeDuctSchedule: boolean; // Duct Schedule optional
  includePipeSchedule: boolean; // Pipe Schedule optional
  includeBoq: boolean;          // BOQ optional
  includeBoqPricing: boolean;   // BOQ with pricing vs without pricing (unpriced takeoff)
  includeApprovalBlock: boolean; // Approval Sign-off block
  includeEngineeringNotes: boolean;
  customNotes?: string;
  clientName?: string;
  projectNumber?: string;
  revision?: string;
  location?: string;
}

export type HvacSystemKind = 'supply' | 'return' | 'exhaust' | 'fresh_air' | 'chilled_water' | 'chilled_water_supply' | 'chilled_water_return' | 'hot_water' | 'other';
export interface HvacSystemRecord {
  id: string;
  tag: string;
  name: string;
  kind: HvacSystemKind;
  equipmentTag: string;
  floor: string;
}
export interface EquipmentRecord {
  id: string;
  tag: string;
  medium: 'air' | 'water';
  type: string;
  manufacturer: string;
  model: string;
  systemIds: string[];
}
export interface NetworkNode {
  equipmentId?: string;
  id: string;
  systemId: string;
  tag: string;
  kind: 'equipment' | 'junction' | 'terminal' | 'boundary';
}
export interface NetworkLink {
  fromNodeId: string;
  toNodeId: string;
}
export interface ProjectSettings {
  networkSectionTags?: Record<string,string>;
  equipmentRegister?: EquipmentRecord[];
  networkNodes?: NetworkNode[];
  ductNetworkLinks?: Record<string, NetworkLink>;
  pipeNetworkLinks?: Record<string, NetworkLink>;
  hvacSystems?: HvacSystemRecord[];
  ductSystemAssignments?: Record<string,string>;
  pipeSystemAssignments?: Record<string,string>;
  technicalResponsible?: string;
  professionalRegistration?: string;
  projectScope?: string;
  projectName: string;
  designerName: string;
  clientName?: string;
  projectNumber?: string;
  revision?: string;
  location?: string;
  companyLogo?: string; // Base64 data URL or image URL for company logo
  approval?: ReportApprovalBlock;
  reportOptions?: ReportOutputOptions;
  installationType: InstallationType;
  unitSystem: UnitSystem;
  targetDuctFrictionPaM: number; // default ~0.8 to 1.0 Pa/m (0.1 in.wg/100ft)
  maxDuctVelocityMs: number; // based on installation type
  maxPipeVelocityMs: number; // based on installation type
  waterTempC: number; // default 10°C (chilled) or 60°C (heating)
  fanEfficiencyPct: number; // default 65%
  pumpEfficiencyPct: number; // default 70%
  // Cost rates (currency neutral or USD / EUR):
  currencySymbol: string;
  ductSteelCostPerKg: number;
  ductInsulationCostPerM2: number;
  ductLaborCostPerM2: number;
  pipeCostPerM: Record<string, number>;
  pipeLaborCostPerM: number;
}

export interface BoqItem {
  id: string;
  category: 'Ductwork' | 'Duct Fittings' | 'Piping' | 'Pipe Fittings & Valves' | 'Insulation & Accessories' | 'Labor & Installation';
  itemCode: string;
  description: string;
  specification: string;
  quantity: number;
  unit: string;
  unitWeightKg?: number;
  totalWeightKg?: number;
  unitRate: number;
  totalCost: number;
}
