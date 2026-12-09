/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { UnitSystem, InstallationType, DuctSection, PipeSection, ProjectSettings } from './types/hvac';
import { createCommercialOfficeDuctNetwork, createHospitalChilledWaterNetwork } from './utils/presets';
import {
  generateBoqItems,
  exportBoqToCsv,
  exportReportToPdf,
  DEFAULT_APPROVAL_BLOCK,
  DEFAULT_REPORT_OPTIONS,
} from './utils/exportBoq';
import { Header, AppTab } from './components/Header';
import { DuctulatorTab } from './components/DuctulatorTab';
import { PipeSizerTab } from './components/PipeSizerTab';
import { NetworkBuilderTab } from './components/NetworkBuilderTab';
import { BoqReportTab } from './components/BoqReportTab';
import { ClearInputsTab } from './components/ClearInputsTab';
import { EngineeringDocsModal } from './components/EngineeringDocsModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MobileBottomNav } from './components/MobileBottomNav';

export default function App() {
  const [language, setLanguage] = useState<'en' | 'pt-BR'>(() => { try { return localStorage.getItem('endyflow-language') === 'pt-BR' ? 'pt-BR' : 'en'; } catch { return 'en'; } });
  useEffect(() => { document.documentElement.lang = language; try { localStorage.setItem('endyflow-language', language); } catch {} }, [language]);
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  const [activeTab, setActiveTab] = useState<AppTab>('ductulator');
  const [unitSystem, setUnitSystem] = useState<UnitSystem>('SI');
  const [installationType, setInstallationType] = useState<InstallationType>('commercial');
  const [showDocsModal, setShowDocsModal] = useState<boolean>(false);
  const [calcResetKey, setCalcResetKey] = useState<number>(0);

  // Active project settings with full Report & Approval configuration
  const [projectSettings, setProjectSettings] = useState<ProjectSettings>({
    projectName: 'JFlow Central HVAC & Hydronic Plant',
    designerName: '',
    clientName: 'Apex Commercial Developments & Facilities',
    projectNumber: 'EFC-2026-HVAC-01',
    revision: 'Rev 01 (Issued for Construction)',
    location: 'Tower 4, Metro Innovation District',
    approval: DEFAULT_APPROVAL_BLOCK,
    reportOptions: DEFAULT_REPORT_OPTIONS,
    installationType: 'commercial',
    unitSystem: 'SI',
    targetDuctFrictionPaM: 0.82, // ~0.10 in.wg/100ft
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
  });

  // Duct and Pipe Networks
  const [ductSections, setDuctSections] = useState<DuctSection[]>(() => createCommercialOfficeDuctNetwork());
  const [pipeSections, setPipeSections] = useState<PipeSection[]>(() => createHospitalChilledWaterNetwork());

  const handleAddDuctSection = (section: DuctSection) => {
    const cum = ductSections.reduce((acc, s) => acc + s.totalPressureDropPa, 0) + section.totalPressureDropPa;
    setDuctSections([...ductSections, { ...section, cumulativePressureDropPa: cum }]);
  };

  const handleAddPipeSection = (section: PipeSection) => {
    const cum = pipeSections.reduce((acc, s) => acc + s.totalHeadLossM, 0) + section.totalHeadLossM;
    setPipeSections([...pipeSections, { ...section, cumulativeHeadLossM: cum }]);
  };

  const handleResetCalculators = () => {
    setCalcResetKey((prev) => prev + 1);
  };

  const handleRestoreSampleData = () => {
    setDuctSections(createCommercialOfficeDuctNetwork());
    setPipeSections(createHospitalChilledWaterNetwork());
    setProjectSettings({
      projectName: 'JFlow Central HVAC & Hydronic Plant',
      designerName: 'David Adebayo, PE',
      clientName: 'Apex Commercial Developments & Facilities',
      projectNumber: 'EFC-2026-HVAC-01',
      revision: 'Rev 01 (Issued for Construction)',
      location: 'Tower 4, Metro Innovation District',
      approval: DEFAULT_APPROVAL_BLOCK,
      reportOptions: DEFAULT_REPORT_OPTIONS,
      installationType: 'commercial',
      unitSystem: 'SI',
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
    });
    setCalcResetKey((prev) => prev + 1);
  };

  const handleExportPdf = () => {
    const boqItems = generateBoqItems(ductSections, pipeSections, projectSettings);
    exportReportToPdf(ductSections, pipeSections, projectSettings, boqItems);
  };

  const handleExportCsv = () => {
    const boqItems = generateBoqItems(ductSections, pipeSections, projectSettings);
    exportBoqToCsv(boqItems, projectSettings.projectName);
  };

  const handleSelectTab = (tab: AppTab) => {
    if (tab === 'standards') {
      setShowDocsModal(true);
    } else {
      setActiveTab(tab);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-900">
      {/* Top Bar Navigation (Clean, no install or APK buttons) */}
      <Header
        language={language}
        onLanguageChange={setLanguage}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        unitSystem={unitSystem}
        onToggleUnitSystem={setUnitSystem}
        installationType={installationType}
        onChangeInstallationType={(type) => {
          setInstallationType(type);
          setProjectSettings((prev) => ({ ...prev, installationType: type }));
        }}
        onExportPdf={handleExportPdf}
        onExportCsv={handleExportCsv}
      />

      {/* Main Workspace Area with responsive padding */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 md:pb-8">
        {activeTab === 'ductulator' && (
          <DuctulatorTab
            language={language}
            key={`duct-${calcResetKey}`}
            unitSystem={unitSystem}
            installationType={installationType}
            onAddDuctSectionToNetwork={handleAddDuctSection}
          />
        )}

        {activeTab === 'pipesizer' && (
          <PipeSizerTab
          language={language}
            key={`pipe-${calcResetKey}`}
            unitSystem={unitSystem}
            installationType={installationType}
            onAddPipeSectionToNetwork={handleAddPipeSection}
          />
        )}

        {activeTab === 'network' && (
          <NetworkBuilderTab
          language={language}
            unitSystem={unitSystem}
            installationType={installationType}
            ductSections={ductSections}
            setDuctSections={setDuctSections}
            pipeSections={pipeSections}
            setPipeSections={setPipeSections}
            projectSettings={projectSettings}
            onGoToBoq={() => setActiveTab('boq')}
          />
        )}

        {activeTab === 'boq' && (
          <BoqReportTab
          language={language}
            unitSystem={unitSystem}
            ductSections={ductSections}
            pipeSections={pipeSections}
            settings={projectSettings}
            onUpdateSettings={setProjectSettings}
          />
        )}

        {activeTab === 'clear' && (
          <ClearInputsTab
          language={language}
            unitSystem={unitSystem}
            ductSections={ductSections}
            setDuctSections={setDuctSections}
            pipeSections={pipeSections}
            setPipeSections={setPipeSections}
            projectSettings={projectSettings}
            setProjectSettings={setProjectSettings}
            onResetCalculators={handleResetCalculators}
            onRestoreSampleData={handleRestoreSampleData}
          />
        )}
      </main>

      {/* Footer (No APK or install buttons) */}
      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-xs text-slate-500 mb-14 md:mb-0">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            <span>JFlow HVAC Engineering Suite</span>
            <span className="mx-2">·</span>
            <span>{tr("ASHRAE Fundamentals & Darcy-Weisbach Formulation", "Fundamentos ASHRAE e formulação Darcy-Weisbach")}</span>
            <span className="mx-2">·</span>
            <span>{tr("Water 0°C to 100°C", "Água de 0°C a 100°C")}</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setActiveTab('clear')}
              className="text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>{tr("🗑️ Clear Inputs", "🗑️ Limpar dados")}</span>
            </button>
            <button
              onClick={() => setShowDocsModal(true)}
              className="text-slate-600 hover:text-slate-900 underline font-medium cursor-pointer"
            >
              {tr("Formula Specifications & Standards", "Especificações de fórmulas e normas")}
            </button>
            <span>v2026.1</span>
          </div>
        </div>
      </footer>

      {/* Engineering Standards and Formulas Modal */}
      <EngineeringDocsModal
          language={language}
        isOpen={showDocsModal}
        onClose={() => setShowDocsModal(false)}
      />

      {/* Offline Connectivity Status Toast */}
      <OfflineIndicator language={language} />

      {/* Mobile Bottom Navigation Dock (5 clean tabs, no APK button) */}
      <MobileBottomNav
        language={language}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
      />
    </div>
  );
}
