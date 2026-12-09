/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UnitSystem, InstallationType } from '../types/hvac';
import {
  Wind,
  Droplets,
  Network,
  FileSpreadsheet,
  BookOpen,
  FileDown,
  Building2,
  Home,
  Factory,
  RotateCcw,
} from 'lucide-react';

export type AppTab = 'ductulator' | 'pipesizer' | 'network' | 'boq' | 'standards' | 'clear';

interface HeaderProps {
  language?: 'en' | 'pt-BR';
  onLanguageChange: (language: 'en' | 'pt-BR') => void;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  unitSystem: UnitSystem;
  onToggleUnitSystem: (unit: UnitSystem) => void;
  installationType: InstallationType;
  onChangeInstallationType: (type: InstallationType) => void;
  onExportPdf: () => void;
  onExportCsv: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  language = 'en',
  onLanguageChange,
  activeTab,
  onSelectTab,
  unitSystem,
  onToggleUnitSystem,
  installationType,
  onChangeInstallationType,
  onExportPdf,
}) => {
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  const tabs = [
    {
      id: 'ductulator' as const,
      name: tr("Duct Sizer", "Dimensionamento de dutos"),
      badge: 'ASHRAE',
      icon: Wind,
      title: 'ASHRAE Equal Friction Air Ductulator',
    },
    {
      id: 'pipesizer' as const,
      name: tr("Hydronic Sizing", "Dimensionamento hidráulico"),
      badge: 'Darcy-W.',
      icon: Droplets,
      title: 'Darcy-Weisbach Hydronic Pipe Sizing (0-100°C)',
    },
    {
      id: 'network' as const,
      name: tr("Network Builder", "Rede de instalações"),
      badge: tr("Multi-branch", "Multirramais"),
      icon: Network,
      title: 'Combined HVAC & Hydronic Network Flow System',
    },
    {
      id: 'boq' as const,
      name: tr("Design Report", "Relatório de projeto"),
      badge: tr("Report & BOQ", "Relatório e quantitativos"),
      icon: FileSpreadsheet,
      title: 'JFlow Design Report, Technical Schedules & BOQ',
    },
    {
      id: 'clear' as const,
      name: tr("Clear Inputs", "Limpar dados"),
      badge: tr("Reset", "Redefinir"),
      icon: RotateCcw,
      title: 'Clear all inputs, reset calculators, or restore sample presets',
    },
    {
      id: 'standards' as const,
      name: tr("Standards & Formulas", "Normas e fórmulas"),
      badge: tr("Docs", "Documentação"),
      icon: BookOpen,
      title: 'Engineering Equations, Standards & Technical References',
    },
  ];

  return (
    <header className="sticky top-0 z-30 bg-black border-b border-slate-800 text-white shadow-md">
      {/* Top Tier: Brand & Global Engineering Controls */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4">
          {/* Brand Wordmark & Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <img
              src="/jflow-icon.png"
              alt="JFlow"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-contain bg-slate-800 p-0.5 border border-slate-700 shadow-xs"
              onError={(e) => {
                // Fallback to SVG if needed
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
                  <span className="text-red-500">J</span>Flow
                </span>
                <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                  HVAC Design &amp; Calculation
                </span>
              </div>
              <span className="text-[10px] text-slate-400 hidden xs:inline-block">
                ASHRAE &amp; Darcy-Weisbach Engine
              </span>
            </div>
          </div>

          {/* Quick Engineering Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <select aria-label="Language / Idioma" value={language} onChange={e => onLanguageChange(e.target.value === 'pt-BR' ? 'pt-BR' : 'en')} className="bg-slate-800 text-white border border-slate-700 rounded px-1 py-1 text-xs"><option value="en">EN</option><option value="pt-BR">PT-BR</option></select>
            {/* Unit System Toggle (Always visible on mobile & tablet & desktop) */}
            <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs shrink-0">
              <button
                type="button"
                onClick={() => onToggleUnitSystem('SI')}
                className={`px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  unitSystem === 'SI'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="International System of Units (Metric: mm, Pa, m³/h, L/s)"
              >
                <span className="sm:hidden">SI</span>
                <span className="hidden sm:inline">{tr("SI (Metric)", "SI (Métrico)")}</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleUnitSystem('IP')}
                className={`px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  unitSystem === 'IP'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Inch-Pound Units (Imperial: in, in.wg, CFM, GPM)"
              >
                <span className="sm:hidden">IP</span>
                <span className="hidden sm:inline">{tr("IP (Imperial)", "IP (Imperial)")}</span>
              </button>
            </div>

            {/* Installation selector */}
            <div className="relative shrink-0">
              <select
                aria-label="Installation Environment"
                value={installationType}
                onChange={(e) => onChangeInstallationType(e.target.value as InstallationType)}
                className="bg-slate-800 hover:bg-slate-750 border border-slate-700 text-xs text-slate-200 rounded-lg px-2 sm:px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer font-medium appearance-none pr-6 sm:pr-7"
              >
                <option value="residential">{tr("Residential", "Residencial")}</option>
                <option value="commercial">{tr("Commercial", "Comercial")}</option>
                <option value="industrial">{tr("Industrial", "Industrial")}</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-1.5 text-slate-400">
                {installationType === 'residential' && <Home className="w-3 h-3 text-slate-400" />}
                {installationType === 'commercial' && <Building2 className="w-3 h-3 text-slate-400" />}
                {installationType === 'industrial' && <Factory className="w-3 h-3 text-slate-400" />}
              </div>
            </div>

            {/* Export PDF Button */}
            <button
              type="button"
              onClick={onExportPdf}
              className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shadow-sm shrink-0 cursor-pointer"
              title="Export complete JFlow Design Report to PDF"
            >
              <FileDown className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{tr("Export Report PDF", "Exportar relatório PDF")}</span>
              <span className="sm:hidden">PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Second Tier: Dedicated Full-Width Tab Navigation Strip */}
      <div className="bg-slate-950/80 border-t border-slate-800/80 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
          <nav
            aria-label="Main Navigation Tabs"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-1.5 sm:py-2 scroll-smooth"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  title={tab.title}
                  className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-xs font-semibold rounded-lg whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-400/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80 bg-slate-900/60 border border-slate-800/80'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-400'
                    }`}
                  />
                  <span>{tab.name}</span>
                  <span
                    className={`hidden md:inline-block text-[10px] px-1.5 py-0.2 rounded font-mono ${
                      isActive
                        ? 'bg-blue-700 text-blue-100'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
};
